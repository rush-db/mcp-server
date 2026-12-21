import { beforeEach, describe, expect, it, vi } from 'vitest'

const runSqlCalls: Array<[string, unknown]> = []
let reply: (sql: string, options: any) => Promise<any> = async () => ({ data: [] })

vi.mock('../util/db.js', () => ({
  isDirectMode: () => false,
  db: {
    ai: {
      runSql: (sql: string, options: unknown) => (runSqlCalls.push([sql, options]), reply(sql, options))
    }
  }
}))

const httpError = (status: number, message: string, body: Record<string, unknown> = {}) =>
  Object.assign(new Error(`${status} ${message}`), { status, body, ...(body.code ? { code: body.code } : {}) })

beforeEach(() => {
  runSqlCalls.length = 0
})

describe('runSql', () => {
  it('asks for the rows as selected, without a count, and tabulates them', async () => {
    const { runSql } = await import('../tools/runSql.js')
    reply = async () => ({
      data: [{ data: { city: 'Berlin', people: 3 } }, { data: { city: 'Paris', people: 2, extra: true } }]
    })
    const result = await runSql({ sql: 'SELECT 1', limit: 2 })
    expect(runSqlCalls).toEqual([['SELECT 1', { skip: 0, limit: 2, expand: false, total: false }]])
    expect(result).toEqual({
      columns: ['city', 'people', 'extra'],
      rows: [
        ['Berlin', 3, null],
        ['Paris', 2, true]
      ],
      skip: 0,
      hasMore: true
    })
  })

  it('caps the page at 1000 rows', async () => {
    const { runSql } = await import('../tools/runSql.js')
    reply = async () => ({ data: [] })
    await runSql({ sql: 'SELECT 1', limit: 5000, skip: -3 })
    expect(runSqlCalls[0][1]).toMatchObject({ skip: 0, limit: 1000 })
  })

  it('falls back for a server from before the SQL path, keeping the selected columns', async () => {
    const { runSql } = await import('../tools/runSql.js')
    reply = async (_sql, options) => {
      if (options.expand === false) throw httpError(400, 'Unrecognized key(s) in object: \'expand\', \'total\'')
      return { data: [{ data: { __id: 'r1', name: 'Ann', age: 3, __columns: { name: 'Ann' } } }] }
    }
    const result = await runSql({ sql: 'SELECT __id, "name" FROM "Person"' })
    expect(runSqlCalls).toHaveLength(2)
    expect(result.columns).toEqual(['__id', 'name'])
    expect(result.rows).toEqual([['r1', 'Ann']])
  })

  it('passes catalog warnings along', async () => {
    const { runSql, runSqlText } = await import('../tools/runSql.js')
    const warning = { kind: 'unknownValue', labels: ['Person'], property: 'city', value: 'berlin' }
    reply = async () => ({ data: [], catalogWarnings: [warning] })
    const result = await runSql({ sql: 'SELECT 1' })
    expect(result.warnings).toEqual([warning])
    expect(runSqlText(result, 'CATALOG WARNINGS: …')).toMatch(/^CATALOG WARNINGS: …\n\nNo rows/)
  })

  it('describes a refused statement with its code and hint', async () => {
    const { describeSqlError } = await import('../tools/runSql.js')
    const error = httpError(400, 'table "persons" not found. Did you mean "Person"?', {
      code: 'not_found',
      hint: 'Use only tables and columns the schema lists; quote them as spelled.'
    })
    expect(describeSqlError(error)).toBe(
      'SQL error (not_found): table "persons" not found. Did you mean "Person"?\n' +
        'Hint: Use only tables and columns the schema lists; quote them as spelled.'
    )
    expect(describeSqlError(httpError(408, 'query exceeded its 15000 ms deadline', { code: 'cancelled' }))).toMatch(
      /^SQL error \(cancelled\)/
    )
    expect(describeSqlError(httpError(500, 'boom'))).toBeUndefined()
    expect(describeSqlError(new Error('network down'))).toBeUndefined()
  })
})

describe('tool profiles', () => {
  it('defaults to SQL, honours the request and the environment, and keeps direct mode classic', async () => {
    const { parseToolProfile, resolveToolProfile } = await import('../profiles.js')
    expect(resolveToolProfile({ direct: false })).toBe('sql')
    expect(resolveToolProfile({ env: 'classic', direct: false })).toBe('classic')
    expect(resolveToolProfile({ requested: 'sql', env: 'classic', direct: false })).toBe('sql')
    expect(resolveToolProfile({ requested: 'sql', direct: true })).toBe('classic')
    expect(parseToolProfile('SearchQuery')).toBe('classic')
    expect(parseToolProfile('all')).toBe('classic')
    expect(parseToolProfile('nope')).toBeUndefined()
  })

  it('the SQL profile lists runSql and hides the SearchQuery read tools', async () => {
    const { tools } = await import('../tools.js')
    const { toolsForProfile, SQL_PROFILE_HIDDEN } = await import('../profiles.js')
    const names = toolsForProfile(tools, 'sql').map((tool) => tool.name)
    expect(names).toContain('runSql')
    expect(names).toContain('getSchemaMarkdown')
    expect(names).toContain('getSearchQuerySpec')
    for (const hidden of SQL_PROFILE_HIDDEN) expect(names).not.toContain(hidden)
    expect(toolsForProfile(tools, 'sql').some((tool) => 'outputSchema' in tool)).toBe(false)
    expect(toolsForProfile(tools, 'classic')).toBe(tools)
  })

  it('runSql is a read tool that needs RushDB Cloud', async () => {
    const { tools, DIRECT_ENGINE_TOOL_NAMES } = await import('../tools.js')
    const tool = tools.find((t) => t.name === 'runSql')!
    expect(tool.annotations.readOnlyHint).toBe(true)
    expect(tool.securitySchemes).toEqual([{ type: 'oauth2', scopes: ['records:read'] }])
    expect(DIRECT_ENGINE_TOOL_NAMES.has('runSql')).toBe(false)
  })
})

describe('token budget', () => {
  // ~4 characters per token. What a client loads before its first tool call:
  // the listed tools (as sent in tools/list) and the server instructions.
  const tokens = (text: string) => Math.ceil(text.length / 4)

  it('keeps the SQL profile well under the classic one', async () => {
    const { tools } = await import('../tools.js')
    const { toolsForProfile } = await import('../profiles.js')
    const { SQL_SYSTEM_PROMPT } = await import('../systemPromptSql.js')
    const { SYSTEM_PROMPT } = await import('../systemPrompt.js')
    const sql = tokens(JSON.stringify(toolsForProfile(tools, 'sql'))) + tokens(SQL_SYSTEM_PROMPT)
    const classic = tokens(JSON.stringify(tools)) + tokens(SYSTEM_PROMPT)
    console.info(`fixed context: sql ~${sql} tokens, classic ~${classic} tokens`)
    expect(tokens(SQL_SYSTEM_PROMPT)).toBeLessThan(1_000)
    expect(sql).toBeLessThan(classic * 0.6)
  })
})
