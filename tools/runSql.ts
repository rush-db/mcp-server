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
import { errorInfo, type CatalogWarning } from '../util/catalog.js'

export const RUN_SQL_DEFAULT_LIMIT = 100
export const RUN_SQL_MAX_LIMIT = 1000

export type RunSqlResult = {
  columns: string[]
  rows: unknown[][]
  skip: number
  /** A full page came back: there may be more rows at skip + limit. */
  hasMore: boolean
  warnings?: CatalogWarning[]
}

// A server from before the SQL path refuses these options (its body schema is strict).
const LEAN = { expand: false, total: false }

const isUnknownOptionError = (error: unknown) => {
  const { status } = errorInfo(error)
  return status === 400 && /unrecognized key|expand|total/i.test(String((error as Error)?.message ?? ''))
}

/**
 * A row as the statement selected it. From a server that loads records, a row
 * whose `__id` names a record comes back as that record with the selected
 * columns under `__columns`.
 */
const selectedColumns = (row: Record<string, any>): Record<string, unknown> => {
  if (row && typeof row.__columns === 'object' && row.__columns) {
    return row.__id !== undefined ? { __id: row.__id, ...row.__columns } : row.__columns
  }
  return row
}

/** Rows as one header and value arrays: the column names are not repeated per row. */
export function tabulate(rows: Array<Record<string, unknown>>): { columns: string[]; rows: unknown[][] } {
  const columns: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        columns.push(key)
      }
    }
  }
  return { columns, rows: rows.map((row) => columns.map((column) => row[column] ?? null)) }
}

export async function runSql(params: { sql: string; skip?: number; limit?: number }): Promise<RunSqlResult> {
  const skip = Math.max(0, Math.floor(params.skip ?? 0))
  const limit = Math.min(RUN_SQL_MAX_LIMIT, Math.max(1, Math.floor(params.limit ?? RUN_SQL_DEFAULT_LIMIT)))
  let result: any
  try {
    result = await db.ai.runSql(params.sql, { skip, limit, ...LEAN })
  } catch (error) {
    if (!isUnknownOptionError(error)) throw error
    result = await db.ai.runSql(params.sql, { skip, limit })
  }
  const plain = (result.data ?? []).map((record: any) =>
    selectedColumns((record?.data ?? record) as Record<string, any>)
  )
  const table = tabulate(plain)
  return {
    ...table,
    skip,
    hasMore: plain.length === limit,
    ...(result.catalogWarnings?.length ? { warnings: result.catalogWarnings } : {})
  }
}

/** What a failed statement tells the agent: the engine's reason, its code and what to change. */
export function describeSqlError(error: unknown): string | undefined {
  const { status, code } = errorInfo(error)
  if (status === undefined || status >= 500 || status === 401 || status === 402 || status === 403) return undefined
  const body = (error as any)?.body
  const hint = typeof body?.hint === 'string' ? body.hint : undefined
  const message = String((error as Error)?.message ?? '').replace(/^\d{3}\s+/, '')
  return [`SQL error${code ? ` (${code})` : ''}: ${message}`, hint ? `Hint: ${hint}` : undefined]
    .filter(Boolean)
    .join('\n')
}

/** The text the tool returns: compact JSON, catalog warnings first. */
export function runSqlText(result: RunSqlResult, warningsText: string): string {
  const { warnings: _warnings, ...table } = result
  const body = result.rows.length ? JSON.stringify(table) : `No rows. ${JSON.stringify({ skip: result.skip })}`
  return warningsText ? `${warningsText}\n\n${body}` : body
}
