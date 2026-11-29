import { describe, expect, it } from 'vitest'

import { SEARCH_QUERY_SPEC } from '../searchQuerySpec.js'
import { SPEC_SECTIONS, getSearchQuerySpec } from '../tools/getSearchQuerySpec.js'
import { tools } from '../tools.js'

describe('getSearchQuerySpec sections', () => {
  it('splits the spec into the overview and §1–§14, covering all of it', () => {
    expect(SPEC_SECTIONS.map((s) => s.number)).toEqual([...Array(15).keys()])
    for (const section of SPEC_SECTIONS) {
      expect(section.title, `§${section.number}`).not.toBe('')
      expect(section.when, `§${section.number}`).not.toBe('')
      expect(section.slugs.length, `§${section.number}`).toBeGreaterThan(0)
    }
    const covered = SPEC_SECTIONS.reduce((n, s) => n + s.text.length, 0)
    expect(covered).toBeGreaterThan(SEARCH_QUERY_SPEC.length * 0.99)
  })

  it('returns a short table of contents with no argument', async () => {
    const { spec } = await getSearchQuerySpec()
    expect(spec.length).toBeLessThan(5000)
    expect(spec).toContain('getSearchQuerySpec({ section:')
    expect(spec).toContain('| 1 | WHERE — COMPLETE FILTER & TRAVERSAL REFERENCE |')
    expect(spec).toContain('| 13 | EXAMPLE PATTERNS |')
    expect(spec).toContain('"all"')
    expect(spec).not.toContain('$timeBucket:')
  })

  it('returns one section by number or slug', async () => {
    const where = (await getSearchQuerySpec({ section: 'where' })).spec
    expect(where).toContain('§1) WHERE')
    expect(where).not.toContain('§2) SELECT')
    expect(where).toContain('placeholders')

    expect((await getSearchQuerySpec({ section: 1 })).spec).toBe(where)
    expect((await getSearchQuerySpec({ section: '1' })).spec).toBe(where)
    expect((await getSearchQuerySpec({ section: '§1' })).spec).toBe(where)

    const groupBy = (await getSearchQuerySpec({ section: 'groupBy' })).spec
    expect(groupBy).toContain('§3) GROUPBY')
    expect(groupBy).not.toContain('§4) COLLECT')

    const select = (await getSearchQuerySpec({ section: 'select' })).spec
    expect(select).toContain('§2) SELECT')
    expect(select).not.toContain('§1) WHERE')

    const overview = (await getSearchQuerySpec({ section: 0 })).spec
    expect(overview).toContain('SearchQuery shape:')
    expect(overview).not.toContain('§1) WHERE —')
  })

  it('returns the full text for "all" and rejects an unknown section', async () => {
    expect((await getSearchQuerySpec({ section: 'all' })).spec).toBe(SEARCH_QUERY_SPEC)
    await expect(getSearchQuerySpec({ section: 'nope' })).rejects.toThrow(/Unknown spec section "nope"/)
    await expect(getSearchQuerySpec({ section: 99 })).rejects.toThrow(/Unknown spec section/)
  })

  it('tells agents to ask for the table of contents first', () => {
    const tool = tools.find((t) => t.name === 'getSearchQuerySpec')!
    expect(tool.description).toMatch(/first with no arguments/)
    expect((tool.inputSchema as any).properties.section).toBeDefined()
    expect((tool.inputSchema as any).required).toEqual([])
  })
})
