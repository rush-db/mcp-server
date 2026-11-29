import { describe, expect, it } from 'vitest'

import { EMPTY_STORE_MESSAGE, schemaHasNoLabels, schemaMarkdownText } from '../tools/getSchemaMarkdown.js'

// What the SDK renders for a store without records: the Labels table header, no rows.
const EMPTY_MARKDOWN = '# Graph Schema\n\n## Labels\n\n| Label | Count |\n|-------|------:|\n\n'

const SCHEMA_MARKDOWN =
  '# Graph Schema\n\n## Labels\n\n| Label | Count |\n|-------|------:|\n| `Product` | 1000 |\n\n' +
  '---\n\n## `Product` (1000 records)\n\n### Properties\n\n| Property | Type | Values / Range | Semantic Search |\n' +
  '|----------|------|----------------|-----------------|\n| `name` | string | `a`, `b` | — |\n'

describe('getSchemaMarkdown on an empty store', () => {
  it('detects a schema without labels', () => {
    expect(schemaHasNoLabels(EMPTY_MARKDOWN)).toBe(true)
    expect(schemaHasNoLabels('')).toBe(true)
    expect(schemaHasNoLabels(undefined)).toBe(true)
    expect(schemaHasNoLabels(SCHEMA_MARKDOWN)).toBe(false)
  })

  it('says the database is connected and empty instead of returning an empty schema', () => {
    expect(EMPTY_STORE_MESSAGE).toBe(
      'Connected. The database has no records yet; create records with bulkCreateRecords or createRecord.'
    )
    expect(schemaMarkdownText(EMPTY_MARKDOWN)).toBe(EMPTY_STORE_MESSAGE)
    expect(schemaMarkdownText('')).toBe(EMPTY_STORE_MESSAGE)
    expect(schemaMarkdownText(null)).toBe(EMPTY_STORE_MESSAGE)
  })

  it('names the requested labels when a filter matches none', () => {
    expect(schemaMarkdownText(EMPTY_MARKDOWN, ['Order'])).toMatch(/^Connected\. No records with label 'Order'/)
  })

  it('returns the schema unchanged when there are labels', () => {
    expect(schemaMarkdownText(SCHEMA_MARKDOWN)).toBe(SCHEMA_MARKDOWN)
  })
})
