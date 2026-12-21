// Copyright Collect Software, Inc.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
// http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import { db } from '../util/db.js'

/**
 * Returns the full graph schema as compact Markdown tables.
 * Includes: all labels with record counts, per-label properties with types and
 * value ranges (min/max for numbers/datetimes, sample values for strings),
 * cross-label relationship map, and a "Semantic Search" column per property that
 * shows `sourceType similarityFunction dimensionsd [status]`
 * (e.g. `managed cosine 1536d [ready]`) for indexed properties, or `—` when none.
 *
 * Call this at the start of every conversation before constructing queries.
 * It replaces the need for separate FindLabels + FindProperties + FindRelationships
 * discovery calls in most cases.
 * Pass `force: true` to bypass the 1-hour schema cache and force a fresh recalculation.
 */
export async function getSchemaMarkdown(
  params: { labels?: string[]; force?: boolean; dialect?: 'sql' | 'searchQuery' } = {}
) {
  const result = await db.ai.getSchemaMarkdown(params)
  return result.data
}

export const EMPTY_STORE_MESSAGE =
  'Connected. The database has no records yet; create records with bulkCreateRecords or createRecord.'

/**
 * True when schema Markdown lists no labels: empty text, or a "## Labels" table
 * with a header and no rows. An empty store is a valid state, and an empty
 * schema reads to agents like a failed call, so the tool says so in words.
 */
export function schemaHasNoLabels(markdown: unknown): boolean {
  const text = typeof markdown === 'string' ? markdown.trim() : ''
  if (!text) return true
  const lines = text.split(/\r?\n/)
  const start = lines.findIndex((line) => /^##\s+Labels\s*$/i.test(line.trim()))
  if (start === -1) return false
  const rows: string[] = []
  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim()
    if (/^#{1,6}\s/.test(trimmed) || trimmed === '---') break
    if (trimmed.startsWith('|')) rows.push(trimmed)
  }
  // The first row is the table header; separator rows are only dashes, colons and pipes.
  return rows.slice(1).filter((row) => !/^[|\s:-]+$/.test(row)).length === 0
}

/** The text the MCP tool returns: the schema, or a plain line when there is nothing to show. */
export function schemaMarkdownText(markdown: unknown, labels?: string[]): string {
  if (!schemaHasNoLabels(markdown)) return markdown as string
  if (labels?.length) {
    return `Connected. No records with label ${labels.map((l) => `'${l}'`).join(', ')}; labels are case-sensitive. Call getSchemaMarkdown without labels to list the labels that exist.`
  }
  return EMPTY_STORE_MESSAGE
}
