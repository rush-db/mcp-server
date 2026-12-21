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

import type { ToolName } from './tools.js'

/**
 * Which toolset a session gets.
 *
 * - `sql` (default): questions are answered with SQL (getSchemaMarkdown, then runSql).
 *   The SearchQuery read tools are not listed, so the agent does not learn the DSL first.
 * - `classic`: every tool and the SearchQuery-first instructions, as before the SQL path.
 *
 * Unlisted tools stay callable by name, so a client that scripted findRecords keeps working.
 */
export type ToolProfile = 'sql' | 'classic'

export const DEFAULT_TOOL_PROFILE: ToolProfile = 'sql'

/** Reads `?tools=` / `RUSHDB_MCP_TOOLS`: `classic` (aliases `all`, `searchquery`) or `sql`; anything else is unset. */
export function parseToolProfile(value: unknown): ToolProfile | undefined {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (text === 'sql') return 'sql'
  if (text === 'classic' || text === 'all' || text === 'searchquery') return 'classic'
  return undefined
}

/**
 * The profile in effect: the request's, else the environment's, else SQL. A
 * standalone engine has no SQL tool yet (runSql needs RushDB Cloud), so direct
 * mode is always classic.
 */
export function resolveToolProfile({
  requested,
  env,
  direct
}: {
  requested?: ToolProfile
  env?: string
  direct: boolean
}): ToolProfile {
  if (direct) return 'classic'
  return requested ?? parseToolProfile(env) ?? DEFAULT_TOOL_PROFILE
}

/** SearchQuery read tools the SQL profile does not list: runSql answers what they answer. */
export const SQL_PROFILE_HIDDEN = new Set<ToolName>([
  'findRecords',
  'findRelationships',
  'findLabels',
  'findProperties',
  'findPropertyById',
  'propertyValues',
  'getSchema',
  'getQueryBuilderPrompt',
  'findOneRecord',
  'findUniqRecord'
])

/** Descriptions that read differently when SQL is the way to answer questions. */
export const SQL_PROFILE_DESCRIPTIONS: Partial<Record<ToolName, string>> = {
  getSchemaMarkdown:
    'STEP 0 — call once at the start of the conversation. Returns how to query this project in SQL ' +
    '(tables, columns, relationship tables, temporal rules), every label with its record count, its properties ' +
    'with type and sample values or ranges, the relationships, the owner\'s certified metrics and filters (SQL to ' +
    'use as written), and where synced data comes from. Then answer with runSql. ' +
    '`labels` narrows the output; `force: true` skips the 1-hour schema cache.',
  getSearchQuerySpec:
    'SearchQuery syntax for the `where` of the write tools (bulkDeleteRecords, exportRecords, attachRelation …). ' +
    'Not needed to answer questions: use runSql. No arguments returns the table of contents; pass section for one part.',
  bulkDeleteRecords:
    'Delete all records matching labels + where (SearchQuery syntax, see getSearchQuerySpec). IRREVERSIBLE. ' +
    'REQUIRED: first show the user what it would delete (runSql over the same records), then ask for explicit confirmation.',
  smartSearch:
    'Turns a natural-language question into SQL on the server and runs it. Each call uses AI credits on RushDB Cloud: ' +
    'write the statement yourself with runSql instead, and use this only when the user asks for Smart search.'
}

type Listable = { name: ToolName; description: string; outputSchema?: unknown }

/**
 * The tools a profile lists, with its descriptions. The SQL profile lists no
 * output schemas: they are optional in MCP, about a third of the tool list's
 * size, and results still carry their structured content.
 */
export function toolsForProfile<T extends Listable>(tools: T[], profile: ToolProfile): T[] {
  if (profile === 'classic') return tools
  return tools
    .filter((tool) => !SQL_PROFILE_HIDDEN.has(tool.name))
    .map(({ outputSchema: _outputSchema, ...tool }) =>
      (SQL_PROFILE_DESCRIPTIONS[tool.name] ?
        { ...tool, description: SQL_PROFILE_DESCRIPTIONS[tool.name]! }
      : tool) as T
    )
}
