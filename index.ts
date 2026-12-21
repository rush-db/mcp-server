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

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
  ListPromptsRequestSchema,
  GetPromptRequestSchema
} from '@modelcontextprotocol/sdk/types.js'
import {
  DIRECT_ENGINE_TOOL_NAMES,
  DIRECT_MODE_NOTES,
  ToolName,
  isToolAllowedForScopes,
  tools
} from './tools.js'
import { findLabels } from './tools/findLabels.js'
import { createRecord } from './tools/createRecord.js'
import { updateRecord } from './tools/updateRecord.js'
import { deleteRecord } from './tools/deleteRecord.js'
import { findRecords } from './tools/findRecords.js'
import { getRecord } from './tools/getRecord.js'
import { attachRelation } from './tools/attachRelation.js'
import { updateRelation, type RelationPropertyType } from './tools/updateRelation.js'
import { detachRelation } from './tools/detachRelation.js'
import { findRelationships } from './tools/findRelationships.js'
import { listRelationshipPatterns } from './tools/listRelationshipPatterns.js'
import { analyzeRelationshipPatterns } from './tools/analyzeRelationshipPatterns.js'
import { approveRelationshipPattern } from './tools/approveRelationshipPattern.js'
import { ignoreRelationshipPattern } from './tools/ignoreRelationshipPattern.js'
import { deleteRelationshipPattern } from './tools/deleteRelationshipPattern.js'
import { bulkCreateRecords } from './tools/bulkCreateRecords.js'
import { upsertRecords } from './tools/upsertRecords.js'
import { bulkDeleteRecords } from './tools/bulkDeleteRecords.js'
import { exportRecords } from './tools/exportRecords.js'
import { helpAddToClient } from './tools/helpAddToClient.js'
import { setRecord } from './tools/setRecord.js'
import { findOneRecord } from './tools/findOneRecord.js'
import { findUniqRecord } from './tools/findUniqRecord.js'
import { deleteRecordById } from './tools/deleteRecordById.js'
import { propertyValues } from './tools/propertyValues.js'
import { searchValues } from './tools/searchValues.js'
import { getSchemaSummary } from './tools/getSchemaSummary.js'
import { resolveNames } from './tools/resolveNames.js'
import { getJoinCandidates } from './tools/getJoinCandidates.js'
import { findProperties } from './tools/findProperties.js'
import { findPropertyById } from './tools/findPropertyById.js'
import { deleteProperty } from './tools/deleteProperty.js'
import { listConnections } from './tools/listConnections.js'
import { getConnection } from './tools/getConnection.js'
import { syncConnection } from './tools/syncConnection.js'
import { listImports } from './tools/listImports.js'
import { getImport } from './tools/getImport.js'
import { getRecordsByIds } from './tools/getRecordsByIds.js'
import { findEmbeddingIndexes } from './tools/findEmbeddingIndexes.js'
import { createEmbeddingIndex } from './tools/createEmbeddingIndex.js'
import { deleteEmbeddingIndex } from './tools/deleteEmbeddingIndex.js'
import { getEmbeddingIndexStats } from './tools/getEmbeddingIndexStats.js'
import { upsertEmbeddingVectors } from './tools/upsertEmbeddingVectors.js'
import { vectorSearch } from './tools/vectorSearch.js'
import { listTextIndexes } from './tools/listTextIndexes.js'
import { createTextIndex } from './tools/createTextIndex.js'
import { deleteTextIndex } from './tools/deleteTextIndex.js'
import { listIndexes } from './tools/listIndexes.js'
import { createIndex } from './tools/createIndex.js'
import { deleteIndex } from './tools/deleteIndex.js'
import { textSearch } from './tools/textSearch.js'
import type { VectorSearchParams } from '@rushdb/javascript-sdk'
import { semanticSearch } from './tools/semanticSearch.js'
import { smartSearch } from './tools/smartSearch.js'
import { describeSqlError, runSql, runSqlText } from './tools/runSql.js'
import { getSchema } from './tools/getSchema.js'
import { getSchemaMarkdown, schemaMarkdownText } from './tools/getSchemaMarkdown.js'
import SYSTEM_PROMPT from './systemPrompt.js'
import SQL_SYSTEM_PROMPT from './systemPromptSql.js'
import { parseToolProfile, resolveToolProfile, toolsForProfile, type ToolProfile } from './profiles.js'
import { getSearchQuerySpec } from './tools/getSearchQuerySpec.js'
import { checkDirectEngine, isDirectMode, requestContext, RequestContext } from './util/db.js'
import { describeKnownError, formatCatalogWarnings, type CatalogCheckMode } from './util/catalog.js'
import { fetchApiKeyScopes, resolveRequestContext, makeMcpAuthError } from './util/auth.js'
import { PROTECTED_RESOURCE_PATHS, registerWellKnownRoutes } from './util/wellKnown.js'
import { describeBillingError } from './util/billing.js'

// Replaced with the package version by the production build (esbuild define).
const PACKAGE_VERSION = process.env.RUSHDB_MCP_VERSION ?? 'dev'

type TextContent = {
  type: string
  text?: string
  [key: string]: unknown
}

type ToolResult = {
  content?: TextContent[]
  structuredContent?: Record<string, unknown>
  [key: string]: unknown
}

function toolResult<T extends Record<string, unknown>>(structuredContent: T, text: string) {
  return {
    structuredContent,
    content: [{ type: 'text', text }]
  }
}

// Tool execution failures are results with `isError: true` (MCP spec), so the
// client and the model can tell a failed call from an empty one.
function toolError(text: string) {
  return { ...toolResult({ error: text }, text), isError: true }
}

// Scopes for STDIO mode (RUSHDB_API_KEY env), resolved once at startup.
// HTTP mode carries per-request scopes via requestContext instead.
let stdioScopes: string[] = ['records:read', 'records:write']

function getActiveScopes(): string[] {
  return requestContext.getStore()?.scopes ?? stdioScopes
}

// The stdio server's toolset, from RUSHDB_MCP_TOOLS; HTTP requests may pick their own with ?tools=.
function getActiveToolProfile(): ToolProfile {
  return resolveToolProfile({
    requested: requestContext.getStore()?.toolProfile,
    env: process.env.RUSHDB_MCP_TOOLS,
    direct: isDirectMode()
  })
}

// Counts tool calls per tool and profile; set by the HTTP server's metrics.
let countToolCall: ((tool: string, profile: ToolProfile) => void) | undefined

function getActiveSystemPrompt(): string {
  if (getActiveToolProfile() === 'sql') return SQL_SYSTEM_PROMPT
  if (!isDirectMode()) return SYSTEM_PROMPT
  return `${SYSTEM_PROMPT}

## This server runs against a standalone RushDB engine

Only the tools this server lists are available. The RushDB Cloud features are not: natural-language
search (smartSearch), relationship-pattern suggestions, managed embeddings, and connections and
file imports. Vector search takes a
queryVector you supply (a text query needs managed embeddings), and only external embedding indexes
can be created. Inside a transaction, creating, updating, deleting by id, attaching and importing
records are staged; other writes do not accept a transaction. Explain that boundary plainly if the
user asks for one of these features.`
}

// ─── MCP Server factory ───────────────────────────────────────────────────────
// Each call creates an independent MCP Server instance with all handlers wired.
// In STDIO mode a single server is created once.
// In HTTP mode a new server is created per request (required because Server
// supports only one transport at a time).

function createMcpServer(): Server {
  const server = new Server(
    {
      name: 'rushdb-mcp-server',
      version: PACKAGE_VERSION
    },
    {
      // `instructions` is sent in the MCP initialize response.
      // Conforming clients (ChatGPT, Claude Desktop, etc.) inject this as
      // system-level context before any tool call — it is the canonical way
      // to deliver server-wide behavioural rules to the model automatically.
      instructions: getActiveSystemPrompt(),
      capabilities: {
        tools: {},
        prompts: {}
      }
    }
  )

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    // Read-only sessions (read-only API keys, OAuth consents without
    // records:write) don't see write tools at all.
    const scopes = getActiveScopes()
    return {
      tools: toolsForProfile(tools, getActiveToolProfile())
        .filter(
          (tool) =>
            isToolAllowedForScopes(tool, scopes) &&
            (!isDirectMode() || DIRECT_ENGINE_TOOL_NAMES.has(tool.name))
        )
        .map((tool) =>
          isDirectMode() && DIRECT_MODE_NOTES[tool.name] ?
            { ...tool, description: tool.description + DIRECT_MODE_NOTES[tool.name] }
          : tool
        )
    }
  })

  // Expose RushDB system prompt via MCP Prompts so clients can fetch and inject it
  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: [
        {
          name: 'rushdb.queryBuilder',
          description:
            'RushDB Query Builder system prompt: guides the model to discover labels/properties first and construct validated SearchQuery objects before calling find-related tools.',
          arguments: []
        }
      ]
    }
  })

  server.setRequestHandler(GetPromptRequestSchema, async (request: any) => {
    const name = request.params.name as string
    if (name !== 'rushdb.queryBuilder') {
      throw new McpError(ErrorCode.InvalidRequest, `Unknown prompt: ${name}`)
    }
    return {
      description:
        'RushDB Query Builder system prompt to enable discovery-first, schema-safe SearchQuery construction before find-related tool calls.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: getActiveSystemPrompt()
          }
        }
      ]
    }
  })

  server.setRequestHandler(CallToolRequestSchema, async (request: any) => {
    const toolName = request.params.name as ToolName
    const args = request.params.arguments || {}

    const toolDefinition = tools.find((tool) => tool.name === toolName)
    if (toolDefinition) countToolCall?.(toolName, getActiveToolProfile())
    if (isDirectMode() && !DIRECT_ENGINE_TOOL_NAMES.has(toolName)) {
      throw new McpError(
        ErrorCode.InvalidRequest,
        `Tool ${toolName} requires RushDB Cloud and is not available with RUSHDB_MODE=direct.`
      )
    }
    if (toolDefinition && !isToolAllowedForScopes(toolDefinition, getActiveScopes())) {
      throw new McpError(
        ErrorCode.InvalidRequest,
        `Tool ${toolName} is not available: this session is read-only (the API key or OAuth consent does not grant records:write).`
      )
    }

    try {
      const result = await (async () => {
        switch (toolName) {
          case 'getSchemaMarkdown': {
            const dialect =
              args.dialect === 'sql' || args.dialect === 'searchQuery' ? args.dialect
              : getActiveToolProfile() === 'sql' ? 'sql'
              : undefined
            const md = await getSchemaMarkdown({
              labels: args.labels as string[] | undefined,
              force: args.force as boolean | undefined,
              ...(dialect ? { dialect } : {})
            })
            const markdown = schemaMarkdownText(md, args.labels as string[] | undefined)
            return toolResult({ markdown }, markdown)
          }

          case 'getSchema': {
            const schema = await getSchema({
              labels: args.labels as string[] | undefined,
              force: args.force as boolean | undefined
            })
            return toolResult(
              { schema: schema ?? [] },
              schema ? JSON.stringify(schema, null, 2) : 'No schema data found.'
            )
          }

          case 'findLabels':
            const foundLabels = await findLabels({
              where: args.where as Record<string, any> | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined,
              orderBy: args.orderBy as Record<string, 'asc' | 'desc'> | undefined
            })
            return toolResult(
              { labels: foundLabels },
              foundLabels.length > 0 ?
                foundLabels.map((l: any) => `${l.name}: ${l.count} records`).join('\n')
              : 'No labels found'
            )

          case 'createRecord':
            const createResult = await createRecord({
              label: args.label as string,
              data: args.data as Record<string, any>,
              transactionId: args.transactionId as string | undefined,
              options: args.options
            })
            return toolResult(createResult, `${createResult.message}\nID: ${createResult.id}`)

          case 'updateRecord':
            const updateResult = await updateRecord({
              recordId: args.recordId as string,
              label: args.label as string,
              data: args.data as Record<string, any>,
              transactionId: args.transactionId as string | undefined
            })
            return toolResult(updateResult, updateResult.message)

          case 'deleteRecord':
            const deleteResult = await deleteRecord({
              recordId: args.recordId as string,
              transactionId: args.transactionId as string | undefined
            })
            return toolResult(deleteResult, deleteResult.message)

          case 'findRecords':
            const foundRecords = await findRecords({
              labels: args.labels as string[] | undefined,
              where: args.where as Record<string, any> | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined,
              orderBy: args.orderBy as Record<string, 'asc' | 'desc'> | undefined,
              select: args.select as Record<string, any> | undefined,
              aggregate: args.aggregate as
                | Record<string, { fn: string; field?: string; alias?: string; where?: any }>
                | undefined,
              groupBy: args.groupBy as string[] | undefined,
              check: args.check as CatalogCheckMode | undefined
            })

            const isAggregate = Boolean(args.select) || Boolean(args.aggregate) || Boolean(args.groupBy)
            const isEmpty =
              isAggregate ? false : (
                Array.isArray((foundRecords as any)?.data) && (foundRecords as any).data.length === 0
              )
            // Catalog warnings go first: on an empty result they are usually the answer.
            const recordsWarnings = formatCatalogWarnings(foundRecords.warnings ?? [])
            const recordsText = isEmpty ? 'No matching records found.' : JSON.stringify(foundRecords, null, 2)
            return toolResult(
              foundRecords as Record<string, unknown>,
              recordsWarnings ? `${recordsWarnings}\n\n${recordsText}` : recordsText
            )

          case 'getRecord':
            const record = await getRecord({
              recordId: args.recordId as string
            })
            return toolResult(
              { record: record ?? null },
              record ? JSON.stringify(record, null, 2) : 'Record not found'
            )

          case 'attachRelation':
            const attachResult = await attachRelation({
              sourceId: args.sourceId as string,
              targetId: args.targetId as string | undefined,
              targetIds: args.targetIds as string[] | undefined,
              relationType: args.relationType as string | undefined,
              direction: args.direction as 'outgoing' | 'incoming' | 'bidirectional' | undefined,
              properties: args.properties as Record<string, unknown> | undefined,
              transactionId: args.transactionId as string | undefined
            })
            return toolResult(attachResult, attachResult.message)

          case 'detachRelation':
            const detachResult = await detachRelation({
              sourceId: args.sourceId as string,
              targetId: args.targetId as string | undefined,
              targetIds: args.targetIds as string[] | undefined,
              relationType: args.relationType as string | undefined,
              direction: args.direction as 'outgoing' | 'incoming' | 'bidirectional' | undefined
            })
            return toolResult(detachResult, detachResult.message)

          case 'updateRelation':
            const updateRelationResult = await updateRelation({
              sourceId: args.sourceId as string,
              targetId: args.targetId as string | undefined,
              targetIds: args.targetIds as string[] | undefined,
              relationType: args.relationType as string,
              direction: args.direction as 'outgoing' | 'incoming' | undefined,
              set: args.set as Record<string, unknown> | undefined,
              unset: args.unset as string[] | undefined,
              types: args.types as Record<string, RelationPropertyType> | undefined
            })
            return toolResult(updateRelationResult, updateRelationResult.message)

          case 'findRelationships':
            const relations = await findRelationships({
              where: args.where as Record<string, any> | undefined,
              source: args.source as { labels?: string[]; where?: Record<string, any> } | undefined,
              target: args.target as { labels?: string[]; where?: Record<string, any> } | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined,
              orderBy: args.orderBy as Record<string, 'asc' | 'desc'> | undefined
            })
            return toolResult(
              { relationships: relations },
              relations.length > 0 ? JSON.stringify(relations, null, 2) : 'No relations found'
            )

          case 'listRelationshipPatterns': {
            const patterns = await listRelationshipPatterns()
            return toolResult(
              patterns,
              patterns.patterns.length > 0 ?
                JSON.stringify(patterns, null, 2)
              : 'No relationship patterns found.'
            )
          }

          case 'analyzeRelationshipPatterns': {
            const analysis = await analyzeRelationshipPatterns()
            const credits = (analysis as any)?.estimatedCredits
            return toolResult(
              analysis,
              typeof credits === 'number' ?
                `Relationship pattern analysis queued (about ${credits} AI credits).`
              : 'Relationship pattern analysis queued.'
            )
          }

          case 'approveRelationshipPattern': {
            const pattern = await approveRelationshipPattern({ id: args.id as string })
            return toolResult(
              { pattern: pattern ?? null },
              pattern ?
                'Pattern approved. Linking runs in the background; listRelationshipPatterns shows lastAppliedAt and sampleMatchCount when done.\n' +
                  JSON.stringify(pattern, null, 2)
              : 'Relationship pattern not found. Nothing was changed.'
            )
          }

          case 'ignoreRelationshipPattern': {
            const pattern = await ignoreRelationshipPattern({ id: args.id as string })
            return toolResult(
              { pattern: pattern ?? null },
              pattern ? JSON.stringify(pattern, null, 2) : 'Relationship pattern not found.'
            )
          }

          case 'deleteRelationshipPattern': {
            const deletePatternResult = await deleteRelationshipPattern({
              id: args.id as string,
              deleteExisting: args.deleteExisting as boolean | undefined
            })
            return toolResult(deletePatternResult, 'Relationship pattern deleted.')
          }

          case 'bulkCreateRecords':
            const bulkCreateResult = await bulkCreateRecords({
              label: args.label as string,
              data: args.data as Record<string, any>[],
              transactionId: args.transactionId as string | undefined,
              options: args.options as { returnResult?: boolean; skipEmptyValues?: boolean } | undefined
            })
            return toolResult(
              bulkCreateResult,
              bulkCreateResult.ids.length ?
                `${bulkCreateResult.message}\nIDs: ${bulkCreateResult.ids.join(', ')}`
              : bulkCreateResult.message
            )

          case 'upsertRecords': {
            const upsertResult = await upsertRecords({
              label: args.label as string,
              data: args.data as Record<string, any>[],
              mergeBy: args.mergeBy as string[],
              mergeStrategy: args.mergeStrategy as 'append' | 'rewrite' | undefined,
              transactionId: args.transactionId as string | undefined,
              options: args.options as { returnResult?: boolean; skipEmptyValues?: boolean } | undefined
            })
            return toolResult(
              upsertResult,
              upsertResult.ids.length ?
                `${upsertResult.message}\nIDs: ${upsertResult.ids.join(', ')}`
              : upsertResult.message
            )
          }

          case 'bulkDeleteRecords':
            const bulkDeleteResult = await bulkDeleteRecords({
              labels: args.labels as string[] | undefined,
              where: args.where as Record<string, any>,
              transactionId: args.transactionId as string | undefined,
              check: args.check as CatalogCheckMode | undefined
            })
            return toolResult({ success: true, message: bulkDeleteResult.message }, bulkDeleteResult.message)

          case 'exportRecords':
            const exportResult = await exportRecords({
              labels: args.labels as string[] | undefined,
              where: args.where as Record<string, any> | undefined,
              limit: args.limit as number | undefined,
              orderBy: args.orderBy as Record<string, 'asc' | 'desc'> | undefined
            })
            return toolResult(
              exportResult,
              `Export completed at ${exportResult.dateTime}\n\n${exportResult.csv}`
            )

          case 'helpAddToClient':
            const helpAddToClientResult = await helpAddToClient()
            return toolResult(helpAddToClientResult, helpAddToClientResult.instructions)

          case 'getQueryBuilderPrompt':
            return toolResult({ prompt: getActiveSystemPrompt() }, getActiveSystemPrompt())

          case 'getSearchQuerySpec': {
            const spec = await getSearchQuerySpec({ section: args.section as string | number | undefined })
            return toolResult(spec, spec.spec)
          }

          case 'setRecord':
            const setResult = await setRecord({
              recordId: args.recordId as string,
              label: args.label as string,
              data: args.data as Record<string, any>,
              transactionId: args.transactionId as string | undefined
            })
            return toolResult(setResult, setResult.message)

          case 'findOneRecord':
            const foundOneRecord = await findOneRecord({
              labels: args.labels as string[] | undefined,
              where: args.where as Record<string, any> | undefined
            })
            return toolResult(
              { record: foundOneRecord ?? null },
              foundOneRecord ? JSON.stringify(foundOneRecord, null, 2) : 'No matching record found.'
            )

          case 'findUniqRecord':
            const foundUniqRecord = await findUniqRecord({
              labels: args.labels as string[] | undefined,
              where: args.where as Record<string, any> | undefined
            })
            return toolResult(
              { record: foundUniqRecord ?? null },
              foundUniqRecord ? JSON.stringify(foundUniqRecord, null, 2) : 'No unique record found.'
            )

          case 'deleteRecordById':
            const deleteByIdResult = await deleteRecordById({
              recordId: args.recordId as string,
              transactionId: args.transactionId as string | undefined
            })
            return toolResult(deleteByIdResult, deleteByIdResult.message)

          case 'propertyValues': {
            const pvResult = await propertyValues({
              propertyId: args.propertyId as string,
              query: args.query as string | undefined,
              match: args.match as 'contains' | 'prefix' | 'exact' | 'similar' | undefined,
              domainOnMiss: args.domainOnMiss as number | undefined,
              orderBy: args.orderBy as 'asc' | 'desc' | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined
            })
            const pvData = pvResult.data ?? null
            const pvWarnings = formatCatalogWarnings(pvResult.warnings)
            const pvText = pvData ? JSON.stringify(pvData, null, 2) : 'No property values found'
            return toolResult(
              { propertyValues: pvData, ...(pvResult.warnings.length ? { warnings: pvResult.warnings } : {}) },
              pvWarnings ? `${pvWarnings}\n\n${pvText}` : pvText
            )
          }

          case 'searchValues': {
            const found = await searchValues({
              text: args.text as string,
              match: args.match as 'contains' | 'prefix' | 'exact' | 'similar' | undefined,
              labels: args.labels as string[] | undefined,
              limit: args.limit as number | undefined,
              minSimilarity: args.minSimilarity as number | undefined
            })
            return toolResult(
              { searchValues: found ?? null },
              found?.matches?.length ? JSON.stringify(found, null, 2) : 'No stored value matches the text.'
            )
          }

          case 'getSchemaSummary': {
            const summary = await getSchemaSummary({
              labels: args.labels as string[] | undefined,
              fewValues: args.fewValues as number | undefined
            })
            return toolResult({ labels: summary ?? [] }, JSON.stringify(summary ?? [], null, 2))
          }

          case 'resolveNames': {
            const names = await resolveNames({
              text: args.text as string,
              limit: args.limit as number | undefined
            })
            return toolResult(
              { names: names ?? [] },
              names?.length ? JSON.stringify(names, null, 2) : 'No label or property is spelled like that.'
            )
          }

          case 'getJoinCandidates': {
            const candidates = await getJoinCandidates({
              labels: args.labels as string[] | undefined,
              minConfidence: args.minConfidence as number | undefined
            })
            return toolResult(
              { candidates: candidates ?? [] },
              candidates?.length ? JSON.stringify(candidates, null, 2) : 'No join candidates found.'
            )
          }

          case 'listConnections': {
            const connections = (await listConnections()) ?? []
            return toolResult(
              { connections },
              connections.length ? JSON.stringify(connections, null, 2) : 'No connections in this project.'
            )
          }

          case 'getConnection': {
            const connection = await getConnection({ id: args.id as string })
            return toolResult(
              { connection: connection ?? null },
              connection ? JSON.stringify(connection, null, 2) : 'Connection not found.'
            )
          }

          case 'syncConnection': {
            const run = await syncConnection({
              id: args.id as string,
              streams: args.streams as string[] | undefined,
              full: args.full as boolean | undefined
            })
            return toolResult(
              { run },
              `Sync ${run.status} (run ${run.id}). Follow it with getImport.\n${JSON.stringify(run, null, 2)}`
            )
          }

          case 'listImports': {
            const runs = await listImports({
              kind: args.kind as 'file' | 'sync' | undefined,
              connectionId: args.connectionId as string | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined
            })
            return toolResult(
              runs,
              runs.imports.length ? JSON.stringify(runs, null, 2) : 'No import runs found.'
            )
          }

          case 'getImport': {
            const run = await getImport({ id: args.id as string })
            return toolResult(
              { import: run ?? null },
              run ? JSON.stringify(run, null, 2) : 'Import run not found.'
            )
          }

          case 'findProperties':
            const foundProperties = await findProperties({
              where: args.where as Record<string, any> | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined,
              orderBy: args.orderBy as Record<string, 'asc' | 'desc'> | undefined
            })
            return toolResult(
              { properties: foundProperties },
              foundProperties.length > 0 ? JSON.stringify(foundProperties, null, 2) : 'No properties found'
            )
          case 'getRecordsByIds':
            const recordsByIds = await getRecordsByIds({ recordIds: args.recordIds as string[] })
            return toolResult(
              { data: recordsByIds.data, total: recordsByIds.count },
              recordsByIds.count > 0 ? JSON.stringify(recordsByIds.data, null, 2) : 'No records found'
            )

          case 'findPropertyById':
            const foundProperty = await findPropertyById({
              propertyId: args.propertyId as string
            })
            return toolResult(
              { property: foundProperty ?? null },
              foundProperty ? JSON.stringify(foundProperty, null, 2) : 'Property not found'
            )

          case 'deleteProperty':
            const deletePropertyResult = await deleteProperty({
              propertyId: args.propertyId as string
            })
            return toolResult(deletePropertyResult, deletePropertyResult.message)

          case 'findEmbeddingIndexes': {
            const indexes = await findEmbeddingIndexes()
            return toolResult(
              { indexes: indexes ?? [] },
              indexes && indexes.length > 0 ? JSON.stringify(indexes, null, 2) : 'No embedding indexes found'
            )
          }

          case 'createEmbeddingIndex': {
            const newIndex = await createEmbeddingIndex({
              name: args.name as string | undefined,
              label: args.label as string,
              propertyName: args.propertyName as string,
              sourceType: args.sourceType as 'managed' | 'external' | undefined,
              similarityFunction: args.similarityFunction as 'cosine' | 'euclidean' | undefined,
              dimensions: args.dimensions as number | undefined
            })
            return toolResult(
              { index: newIndex ?? null },
              newIndex ? JSON.stringify(newIndex, null, 2) : 'Embedding index created'
            )
          }

          case 'deleteEmbeddingIndex': {
            const deleteIndexResult = await deleteEmbeddingIndex({
              indexId: args.indexId as string
            })
            return toolResult(
              { result: deleteIndexResult ?? null },
              deleteIndexResult ? JSON.stringify(deleteIndexResult, null, 2) : 'Embedding index deleted'
            )
          }

          case 'getEmbeddingIndexStats': {
            const stats = await getEmbeddingIndexStats({
              indexId: args.indexId as string
            })
            return toolResult(
              { stats: stats ?? null },
              stats ? JSON.stringify(stats, null, 2) : 'No stats available'
            )
          }

          case 'upsertEmbeddingVectors': {
            const upsertResult = await upsertEmbeddingVectors({
              indexId: args.indexId as string,
              items: args.items as Array<{ recordId: string; vector: number[] }>
            })
            return toolResult(
              { result: upsertResult ?? null },
              upsertResult ? JSON.stringify(upsertResult, null, 2) : 'Vectors upserted'
            )
          }

          case 'vectorSearch': {
            const searchResults = await vectorSearch({
              index: args.index as string | undefined,
              propertyName: args.propertyName as string | undefined,
              query: args.query as string | undefined,
              queryVector: args.queryVector as number[] | undefined,
              labels: args.labels as string[] | undefined,
              sourceType: args.sourceType as 'managed' | 'external' | undefined,
              similarityFunction: args.similarityFunction as 'cosine' | 'euclidean' | undefined,
              dimensions: args.dimensions as number | undefined,
              where: args.where as Record<string, unknown> | undefined,
              mode: args.mode as 'auto' | 'exact' | 'ann' | undefined,
              ef: args.ef as number | undefined,
              scoreThreshold: args.scoreThreshold as number | undefined,
              text: args.text as VectorSearchParams['text'],
              weight: args.weight as number | undefined,
              prefetchLimit: args.prefetchLimit as number | undefined,
              fusion: args.fusion as VectorSearchParams['fusion'],
              rrfK: args.rrfK as number | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined
            })
            return toolResult(
              { data: searchResults ?? [], total: searchResults?.length ?? 0 },
              searchResults && searchResults.length > 0 ?
                JSON.stringify(searchResults, null, 2)
              : 'No matching records found.'
            )
          }

          case 'listTextIndexes': {
            const indexes = await listTextIndexes()
            return toolResult(
              { indexes: indexes ?? [] },
              indexes && indexes.length > 0 ? JSON.stringify(indexes, null, 2) : 'No text indexes found'
            )
          }

          case 'createTextIndex': {
            const index = await createTextIndex({
              label: args.label as string,
              property: args.property as string,
              name: args.name as string | undefined,
              consistency: args.consistency as 'eventual' | 'immediate' | undefined
            })
            return toolResult({ index }, JSON.stringify(index, null, 2))
          }

          case 'deleteTextIndex': {
            await deleteTextIndex({ name: args.name as string })
            return toolResult({ deleted: true }, `Text index ${args.name as string} dropped`)
          }

          case 'listIndexes': {
            const indexes = await listIndexes()
            return toolResult(
              { indexes },
              indexes.length > 0 ? JSON.stringify(indexes, null, 2) : 'No ordered or unique indexes found'
            )
          }

          case 'createIndex': {
            const index = await createIndex({
              label: args.label as string,
              property: args.property as string,
              unique: args.unique as boolean | undefined,
              name: args.name as string | undefined
            })
            return toolResult({ index }, JSON.stringify(index, null, 2))
          }

          case 'deleteIndex': {
            const dropped = await deleteIndex({ name: args.name as string })
            return toolResult(
              dropped,
              dropped.deleted ? `Index ${args.name as string} dropped` : `No index named ${args.name as string}`
            )
          }

          case 'textSearch': {
            const found = await textSearch({
              query: args.query as string,
              index: args.index as string | undefined,
              property: args.property as string | undefined,
              labels: args.labels as string[] | undefined,
              where: args.where as Record<string, unknown> | undefined,
              allTerms: args.allTerms as boolean | undefined,
              phrase: args.phrase as boolean | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined
            })
            return toolResult(
              found,
              found.data.length > 0 ? JSON.stringify(found, null, 2) : 'No matching records found.'
            )
          }

          case 'semanticSearch': {
            const searchResults = await semanticSearch({
              propertyName: args.propertyName as string,
              query: args.query as string | undefined,
              queryVector: args.queryVector as number[] | undefined,
              labels: args.labels as string[],
              sourceType: args.sourceType as 'managed' | 'external' | undefined,
              similarityFunction: args.similarityFunction as 'cosine' | 'euclidean' | undefined,
              dimensions: args.dimensions as number | undefined,
              where: args.where as Record<string, unknown> | undefined,
              mode: args.mode as 'auto' | 'exact' | 'ann' | undefined,
              ef: args.ef as number | undefined,
              scoreThreshold: args.scoreThreshold as number | undefined,
              limit: args.limit as number | undefined,
              skip: args.skip as number | undefined
            })
            return toolResult(
              { data: searchResults ?? [], total: searchResults?.length ?? 0 },
              searchResults && searchResults.length > 0 ?
                JSON.stringify(searchResults, null, 2)
              : 'No matching records found.'
            )
          }

          case 'runSql': {
            try {
              const sqlResult = await runSql({
                sql: args.sql as string,
                skip: args.skip as number | undefined,
                limit: args.limit as number | undefined
              })
              return toolResult(sqlResult, runSqlText(sqlResult, formatCatalogWarnings(sqlResult.warnings ?? [])))
            } catch (error) {
              // A statement the server refused: say why so the agent can fix it.
              const reason = describeBillingError(error) ?? describeSqlError(error)
              if (reason) return toolError(reason)
              throw error
            }
          }

          case 'smartSearch': {
            const searchResults = await smartSearch({
              prompt: args.prompt as string,
              skip: args.skip as number | undefined,
              limit: args.limit as number | undefined
            })
            return toolResult(
              searchResults,
              searchResults.data.length > 0 ?
                JSON.stringify(searchResults, null, 2)
              : `No matching records found.\n\nGenerated SQL:\n${searchResults.sql}`
            )
          }

          default:
            throw new McpError(ErrorCode.MethodNotFound, 'Tool not found')
        }
      })()

      return result
    } catch (error) {
      console.error('Error executing tool:', error)

      if (error instanceof McpError) {
        throw error
      }

      const message = error instanceof Error ? error.message : String(error)

      // A unique index conflict, a strict catalog check refusal or a RushDB
      // Cloud AI credits refusal names what to fix in its details; say that
      // rather than a bare status.
      const known = describeKnownError(error) ?? describeBillingError(error)
      if (known) {
        const partial = (error as any)?.partialWrite
        return toolError(partial ? `${known}\n${partial}` : known)
      }

      // Direct mode talks to a self-hosted engine with its own URL and token:
      // name those, and leave HTTP errors (a 401 is a wrong token, not a
      // missing one) to the status mapping below.
      if (isDirectMode()) {
        const unreachable =
          message.includes('Invalid URL') ||
          message.includes('Failed to fetch') ||
          message.includes('Network error') ||
          message.includes('ECONNREFUSED')
        if (message.includes('RUSHDB_ENGINE_') || unreachable) {
          const text = unreachable
            ? `Could not reach the RushDB engine at ${process.env.RUSHDB_ENGINE_URL ?? '(RUSHDB_ENGINE_URL unset)'}: ${message}`
            : message
          return toolError(text)
        }
      } else {
        // HTTP mode authenticates every request and carries its credentials in
        // the request context; only stdio reads RUSHDB_API_KEY from the env.
        const hasCredentials = Boolean(requestContext.getStore() || process.env.RUSHDB_API_KEY)
        if (!hasCredentials || message.includes('RUSHDB_API_KEY')) {
          return toolError(
            "It seems like you haven't configured your RushDB credentials. Would you like me to open the RushDB dashboard for you so you can sign up and get your credentials?"
          )
        }
        if (
          message.includes('Invalid URL') ||
          message.includes('Failed to fetch') ||
          message.includes('Network error') ||
          message.includes('ECONNREFUSED')
        ) {
          return toolError(`Could not reach the RushDB API: ${message}`)
        }
      }

      // Map raw HTTP status codes from the SDK fetcher into actionable messages
      // The SDK fetcher throws the bare status; its direct engine transport
      // adds a reason (`401 engine request failed`).
      const httpStatus = /^(\d{3})(?:\s|$)/.exec(message.trim())?.[1]
      if (httpStatus) {
        const status = Number(httpStatus)
        let hint: string
        if (status === 400) {
          hint =
            'Bad request (400): the query or payload is invalid. Check field names, operators, and required arguments. Call getSearchQuerySpec for the correct SearchQuery syntax.'
        } else if (status === 401) {
          hint = isDirectMode()
            ? 'Unauthorized (401): the engine rejected the token. Ask the user to verify RUSHDB_ENGINE_TOKEN for the engine at RUSHDB_ENGINE_URL.'
            : 'Unauthorized (401): the API key is missing or invalid. Ask the user to verify RUSHDB_API_KEY.'
        } else if (status === 403) {
          hint = 'Forbidden (403): access denied. The API key does not have permission for this operation.'
        } else if (status === 404) {
          hint =
            'Not found (404): the requested resource does not exist. Verify that record IDs, project IDs, and label names are correct (labels are case-sensitive). Call getSchemaMarkdown to rediscover the available schema.'
        } else if (status === 409) {
          hint =
            'Conflict (409): the operation conflicts with existing data, such as a value a unique index allows only once, or a concurrent write (retry that). Check for duplicate keys or conflicting constraints.'
        } else if (status === 422) {
          hint =
            'Unprocessable entity (422): the server could not process the request. Check field types and required fields match the schema.'
        } else if (status >= 500) {
          hint = `Server error (${status}): an unexpected error occurred on the RushDB server. Retry the operation or contact support if it persists.`
        } else {
          hint = `HTTP error ${status} from RushDB API.`
        }
        // Keep the server's own reason (the text after the status) beside the hint.
        const reason = message.trim().slice(httpStatus.length).trim()
        return toolError(reason ? `${hint}\nServer said: ${reason}` : hint)
      }

      // Generic error fallback
      return toolError(`Error: ${message}`)
    }
  })

  return server
} // end createMcpServer()

// ─── Launch ───────────────────────────────────────────────────────────────────

const HELP = `rushdb-mcp ${PACKAGE_VERSION}: MCP server for RushDB

Usage: npx -y @rushdb/mcp-server [--help | --version]

Runs an MCP server on stdio. Configure it with environment variables:

RushDB Cloud or a self-hosted RushDB platform
  RUSHDB_API_KEY        API key (required)
  RUSHDB_API_URL        API base URL (default https://api.rushdb.com/api/v1)

A standalone RushDB engine
  RUSHDB_MODE=direct
  RUSHDB_ENGINE_URL     engine base URL, for example http://127.0.0.1:3000
  RUSHDB_ENGINE_TOKEN   engine token
  RUSHDB_ENGINE_SCOPE   tenant on a multitenant engine (optional)

Toolset
  RUSHDB_MCP_TOOLS      sql (default): answer with SQL (getSchemaMarkdown, runSql);
                        classic: every tool and SearchQuery-first instructions
                        (the hosted server takes ?tools=classic on /mcp)

Hosted HTTP mode
  MCP_TRANSPORT=http    serve Streamable HTTP with OAuth instead of stdio
  PORT                  HTTP port (default 3001)

Docs: https://docs.rushdb.com/mcp-server
`

const cliArgs = process.argv.slice(2)
if (cliArgs.includes('--help') || cliArgs.includes('-h')) {
  process.stdout.write(HELP)
  process.exit(0)
}
if (cliArgs.includes('--version') || cliArgs.includes('-v')) {
  process.stdout.write(`${PACKAGE_VERSION}\n`)
  process.exit(0)
}

const mcpTransport = process.env.MCP_TRANSPORT || 'stdio'

if (mcpTransport === 'http') {
  if (isDirectMode()) {
    throw new Error(
      'RUSHDB_MODE=direct supports the local stdio MCP transport only. ' +
        'The HTTP transport provides Platform OAuth and cannot authenticate standalone engine tokens.'
    )
  }
  // ── HTTP / OAuth mode ──
  // Uses Hono + StreamableHTTPServerTransport.
  // Each request gets its own MCP Server instance + per-request RushDB client.
  const { Hono } = await import('hono')
  const { serve } = await import('@hono/node-server')

  // ── Prometheus metrics (request status counters + duration) ──
  // prom-client is CommonJS: in the bundled build its dynamic import resolves to
  // a namespace whose exports sit on `default`.
  const promClient: any = await import('prom-client')
  const client: typeof import('prom-client') = promClient.default ?? promClient
  const register = new client.Registry()
  client.collectDefaultMetrics({ register, prefix: 'rushdb_mcp_' })
  const httpRequestsTotal = new client.Counter({
    name: 'rushdb_mcp_http_requests_total',
    help: 'Total HTTP requests by status class (200/300/400/500)',
    labelNames: ['status'],
    registers: [register]
  })
  const toolCallsTotal = new client.Counter({
    name: 'rushdb_mcp_tool_calls_total',
    help: 'MCP tool calls by tool and toolset profile',
    labelNames: ['tool', 'profile'] as const,
    registers: [register]
  })
  countToolCall = (tool, profile) => toolCallsTotal.labels(tool, profile).inc()
  const httpRequestDuration = new client.Histogram({
    name: 'rushdb_mcp_http_request_duration_seconds',
    help: 'HTTP request duration in seconds',
    labelNames: ['method', 'route'],
    buckets: [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
    registers: [register]
  })

  const httpApp = new Hono()

  // Count every HTTP request by status class + duration (exclude /metrics /health
  // so self-scrapes don't pollute the counters).
  httpApp.use('*', async (c, next) => {
    const route = c.req.path
    const method = c.req.method
    if (route === '/metrics' || route === '/health') return next()
    const end = httpRequestDuration.startTimer()
    await next()
    httpRequestsTotal.labels(String(Math.floor(c.res.status / 100) * 100)).inc()
    end({ method, route })
  })
  const port = Number(process.env.PORT ?? 3001)
  const resourceUrl = process.env.MCP_RESOURCE_URL || `http://localhost:${port}`
  const oauthIssuer = process.env.RUSHDB_OAUTH_ISSUER || 'https://api.rushdb.com'

  // Proxy all OAuth endpoints (authorize, token, etc.) through to platform/core,
  // rewriting Location headers and JSON bodies so redirect URLs stay on the tunnel.
  // RUSHDB_OAUTH_PRODUCTION_ISSUER lets you override the "real" public issuer URL
  // that the platform might embed in its own discovery docs (defaults to api.rushdb.com).
  const productionIssuer = process.env.RUSHDB_OAUTH_PRODUCTION_ISSUER || 'https://api.rushdb.com'
  const rewriteUpstream = (s: string) =>
    s.replaceAll(oauthIssuer, resourceUrl).replaceAll(productionIssuer, resourceUrl)

  // Fetch and cache the proxied oauth-authorization-server doc (rewritten to resourceUrl).
  // Used both for the oauth-authorization-server endpoint AND to synthesize
  // /.well-known/openid-configuration (which platform/core doesn't implement).
  let cachedAuthServerMeta: Record<string, any> | null = null
  const getAuthServerMeta = async (): Promise<Record<string, any>> => {
    if (cachedAuthServerMeta) return cachedAuthServerMeta
    const res = await fetch(`${oauthIssuer}/.well-known/oauth-authorization-server`)
    if (!res.ok) throw new Error(`upstream ${res.status}`)
    const data = await res.json()
    const upstreamIssuer: string = (data as any).issuer || oauthIssuer
    cachedAuthServerMeta = JSON.parse(
      rewriteUpstream(JSON.stringify(data).replaceAll(upstreamIssuer, resourceUrl))
    )
    return cachedAuthServerMeta!
  }

  // /.well-known/oauth-authorization-server — proxy + rewrite
  const serveAuthServerMeta = async (c: any) => {
    try {
      return c.json(await getAuthServerMeta())
    } catch {
      return c.json({ error: 'upstream_unavailable' }, 502 as any)
    }
  }

  // /.well-known/openid-configuration — synthesized from oauth-authorization-server
  // (platform/core doesn't expose this endpoint but ChatGPT requires it to discover
  // the registration_endpoint for RFC 7591 Dynamic Client Registration).
  const serveOpenIdConfig = async (c: any) => {
    try {
      const as = await getAuthServerMeta()
      const oidc: Record<string, any> = {
        issuer: as.issuer ?? resourceUrl,
        authorization_endpoint: as.authorization_endpoint,
        token_endpoint: as.token_endpoint,
        jwks_uri: as.jwks_uri,
        registration_endpoint: as.registration_endpoint,
        scopes_supported: as.scopes_supported,
        response_types_supported: as.response_types_supported ?? ['code'],
        grant_types_supported: as.grant_types_supported,
        code_challenge_methods_supported: as.code_challenge_methods_supported ?? ['S256'],
        token_endpoint_auth_methods_supported: as.token_endpoint_auth_methods_supported ?? ['none'],
        subject_types_supported: ['public'],
        id_token_signing_alg_values_supported: ['RS256'],
        service_documentation: as.service_documentation
      }
      // remove undefined values
      Object.keys(oidc).forEach((k) => oidc[k] === undefined && delete oidc[k])
      return c.json(oidc)
    } catch {
      return c.json({ error: 'upstream_unavailable' }, 502 as any)
    }
  }

  const proxyOAuthEndpoint = async (c: any) => {
    const incomingUrl = new URL(c.req.url)
    const upstreamUrl = new URL(`${oauthIssuer}${c.req.path}`)
    incomingUrl.searchParams.forEach((v, k) => upstreamUrl.searchParams.set(k, v))

    const method = c.req.method as string
    const incomingHeaders = Object.fromEntries(
      [...c.req.raw.headers.entries()].filter(([k]) => {
        const lower = k.toLowerCase()
        // Drop hop-by-hop and host headers that would confuse the upstream
        return ![
          'host',
          'connection',
          'keep-alive',
          'proxy-authorization',
          'te',
          'trailers',
          'transfer-encoding',
          'upgrade'
        ].includes(lower)
      })
    )
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method,
      headers: incomingHeaders,
      body: method !== 'GET' && method !== 'HEAD' ? await c.req.text() : undefined,
      redirect: 'manual'
    })

    const responseText = rewriteUpstream(await upstreamRes.text())
    const headers: Record<string, string> = {}
    upstreamRes.headers.forEach((v, k) => {
      const lower = k.toLowerCase()
      // Strip content-length: rewriteUpstream changes body size; let the runtime recompute it.
      // Strip transfer-encoding: chunked encoding from upstream must not propagate.
      // Strip content-encoding: fetch has already decompressed the body, so forwarding
      // e.g. `gzip` makes clients try to decompress plain JSON (the token response breaks).
      if (lower === 'content-length' || lower === 'transfer-encoding' || lower === 'content-encoding') return
      headers[k] = lower === 'location' ? rewriteUpstream(v) : v
    })
    return new Response(responseText || null, { status: upstreamRes.status, headers })
  }

  // OAuth / OpenID discovery — intercept ANY path ending in a well-known suffix
  // before the /oauth/* catch-all claims it. This handles variants like:
  //   /.well-known/openid-configuration
  //   /mcp/.well-known/openid-configuration
  //   /oauth/token/.well-known/openid-configuration  ← ChatGPT appends to token_endpoint
  //   /.well-known/oauth-authorization-server
  //   /oauth/token/.well-known/oauth-authorization-server
  //   etc.
  httpApp.use('*', async (c, next) => {
    const p = c.req.path
    if (c.req.method === 'GET') {
      if (p.endsWith('/.well-known/openid-configuration') || p === '/.well-known/openid-configuration') {
        return serveOpenIdConfig(c)
      }
      if (
        p.endsWith('/.well-known/oauth-authorization-server') ||
        p === '/.well-known/oauth-authorization-server'
      ) {
        return serveAuthServerMeta(c)
      }
    }
    return next()
  })

  // Proxy OAuth endpoints (authorize / token / JWKS / register / etc.)
  httpApp.all('/oauth/*', proxyOAuthEndpoint)
  httpApp.get('/api/v1/dashboard/mcp-oauth/*', proxyOAuthEndpoint)
  // OpenAI domain verification challenge and the protected resource metadata,
  // then proxy the other /.well-known/* paths (e.g. jwks.json) to platform/core.
  registerWellKnownRoutes(httpApp, proxyOAuthEndpoint, undefined, resourceUrl)

  // MCP Streamable HTTP endpoint
  httpApp.post('/mcp', async (c) => {
    const authHeader = c.req.header('Authorization') || ''
    const bearer = authHeader.replace(/^Bearer\s+/i, '').trim()
    const projectId = c.req.query('project_id')
    const resourceMetadataUrl = `${resourceUrl}${PROTECTED_RESOURCE_PATHS[0]}`

    if (!bearer) {
      c.header(
        'WWW-Authenticate',
        `Bearer resource_metadata="${resourceMetadataUrl}", error="unauthorized", error_description="No token provided"`
      )
      return c.json(
        makeMcpAuthError(
          resourceMetadataUrl,
          'unauthorized',
          'No token provided. Link your RushDB account to continue.'
        ),
        401
      )
    }

    let ctx: RequestContext
    try {
      ctx = await resolveRequestContext(bearer, projectId)
      ctx.toolProfile = parseToolProfile(c.req.query('tools'))
    } catch (e) {
      c.header(
        'WWW-Authenticate',
        `Bearer resource_metadata="${resourceMetadataUrl}", error="invalid_token", error_description="Token verification failed"`
      )
      return c.json(
        makeMcpAuthError(
          resourceMetadataUrl,
          'invalid_token',
          'Token verification failed. Please re-link your RushDB account.'
        ),
        401
      )
    }

    const mcpServer = createMcpServer()
    // WebStandardStreamableHTTPServerTransport works directly with Fetch API
    // Request/Response, which is exactly what Hono provides via c.req.raw.
    // Create a fresh transport per request (stateless — sessionIdGenerator: undefined).
    // enableJsonResponse: true returns a single JSON response instead of SSE stream.
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true })

    // Run inside per-request AsyncLocalStorage context so all tool handlers
    // can access db, scopes, etc. via requestContext.getStore().
    return new Promise<Response>((resolve, reject) => {
      requestContext.run(ctx, async () => {
        try {
          await mcpServer.connect(transport)
          const response = await transport.handleRequest(c.req.raw)
          resolve(response)
        } catch (e) {
          reject(e)
        }
      })
    }).catch((err) => {
      console.error('[MCP HTTP] transport error:', err)
      return new Response(JSON.stringify({ error: 'internal_error', message: String(err) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      })
    })
  })

  const sseProbeResponse = () =>
    new Response(': mcp probe ok\n\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive'
      }
    })

  // GET /mcp — several MCP clients run a strict SSE probe before any POST.
  // Always return SSE here so probe behavior does not depend on Accept headers.
  httpApp.get('/mcp', () => sseProbeResponse())

  // Root info endpoint helps clients/probes avoid generic 404s.
  httpApp.get('/', (c) => {
    const accept = (c.req.header('accept') || '').toLowerCase()
    const probeLikeAccept =
      !accept ||
      accept.includes('text/event-stream') ||
      (accept.includes('*/*') && !accept.includes('text/html'))

    if (probeLikeAccept) {
      return sseProbeResponse()
    }

    return c.json({
      status: 'ok',
      name: 'rushdb-mcp-server',
      endpoints: ['/mcp', '/health', '/.well-known/openid-configuration']
    })
  })

  // Health check for load balancer probes
  httpApp.get('/health', (c) => c.text('ok'))

  // Prometheus metrics (Prometheus text format)
  httpApp.get('/metrics', async (c) => {
    c.header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
    return c.text(await register.metrics())
  })

  serve({ fetch: httpApp.fetch, port }, (info) => {
    process.stderr.write(`RushDB MCP HTTP server running on port ${info.port}\n`)
    process.stderr.write(`Resource URL: ${resourceUrl}\n`)
    process.stderr.write(`Set MCP_TRANSPORT=http to enable this mode\n`)
  })
} else {
  // ── STDIO mode (default) ──
  // In direct mode, fail at startup with a clear message when the engine settings
  // are missing or nothing answers at RUSHDB_ENGINE_URL.
  if (isDirectMode()) {
    try {
      await checkDirectEngine()
    } catch (error) {
      process.stderr.write(
        `RushDB MCP server: ${error instanceof Error ? error.message : String(error)}\n`
      )
      process.exit(1)
    }
  }
  // Resolve the API key's access level up front so read-only keys hide write tools.
  if (process.env.RUSHDB_API_KEY && !isDirectMode()) {
    try {
      stdioScopes = await fetchApiKeyScopes(process.env.RUSHDB_API_KEY)
    } catch (error) {
      process.stderr.write(
        `RushDB MCP server: ${error instanceof Error ? error.message : String(error)}. Check RUSHDB_API_KEY.\n`
      )
      process.exit(1)
    }
  }
  const server = createMcpServer()
  const transport = new StdioServerTransport()
  await server.connect(transport)
}
