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

  it('does not retry a statement error that only mentions a column called total', async () => {
    const { runSql } = await import('../tools/runSql.js')
    reply = async () => {
      throw httpError(400, 'column "total" not found', { code: 'not_found' })
    }
    await expect(runSql({ sql: 'SELECT total FROM "Order"' })).rejects.toMatchObject({ status: 400 })
    expect(runSqlCalls).toHaveLength(1)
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

describe('the toolset', () => {
  const REMOVED = ['getSearchQuerySpec', 'getQueryBuilderPrompt', 'findRecords']
  const WITH_WHERE = [
    'findOneRecord',
    'findUniqRecord',
    'findRelationships',
    'findLabels',
    'findProperties',
    'exportRecords',
    'bulkDeleteRecords'
  ]

  it('answers questions with runSql; the SearchQuery spec, prompt and findRecords are gone', async () => {
    const { tools } = await import('../tools.js')
    const names = tools.map((tool) => tool.name)
    expect(names).toContain('runSql')
    expect(names).toContain('exportRecords')
    for (const removed of REMOVED) expect(names).not.toContain(removed)
    expect(JSON.stringify(tools.map(({ description, inputSchema }) => ({ description, inputSchema })))).not.toMatch(
      /\b(getSearchQuerySpec|getQueryBuilderPrompt|findRecords)\b/
    )
  })

  it('every tool that filters with where says the syntax itself', async () => {
    const { tools } = await import('../tools.js')
    for (const name of WITH_WHERE) {
      const tool = tools.find((t) => t.name === name)!
      expect(tool.description, name).toMatch(/where: \{ field: value \}.*\$contains/)
    }
  })

  it('runSql is a read tool offered on RushDB Cloud and on a standalone engine', async () => {
    const { tools, DIRECT_ENGINE_TOOL_NAMES } = await import('../tools.js')
    const tool = tools.find((t) => t.name === 'runSql')!
    expect(tool.annotations.readOnlyHint).toBe(true)
    expect(tool.securitySchemes).toEqual([{ type: 'oauth2', scopes: ['records:read'] }])
    expect(DIRECT_ENGINE_TOOL_NAMES.has('runSql')).toBe(true)
  })
})

describe('token budget', () => {
  // ~4 characters per token. What a client loads before its first tool call:
  // the tools as tools/list sends them (no output schemas) and the server instructions.
  const tokens = (text: string) => Math.ceil(text.length / 4)

  it('keeps the fixed context small', async () => {
    const { tools } = await import('../tools.js')
    const { SYSTEM_PROMPT } = await import('../systemPrompt.js')
    const listed = tools.map(({ outputSchema: _outputSchema, ...tool }) => tool)
    const fixed = tokens(JSON.stringify(listed)) + tokens(SYSTEM_PROMPT)
    console.info(
      `fixed context: ~${fixed} tokens (tools ~${tokens(JSON.stringify(listed))}, instructions ~${tokens(SYSTEM_PROMPT)}; ` +
        `with output schemas ~${tokens(JSON.stringify(tools)) + tokens(SYSTEM_PROMPT)})`
    )
    expect(tokens(SYSTEM_PROMPT)).toBeLessThan(1_000)
    expect(fixed).toBeLessThan(20_000)
  })
})
