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

import type { Schema } from 'jsonschema'
import { isCloudOnlyMethod } from '@rushdb/javascript-sdk'

export type ToolName =
  | 'getSchemaMarkdown'
  | 'getSchema'
  | 'findLabels'
  | 'createRecord'
  | 'updateRecord'
  | 'deleteRecord'
  | 'findRecords'
  | 'getRecord'
  | 'getRecordsByIds'
  | 'attachRelation'
  | 'detachRelation'
  | 'updateRelation'
  | 'findRelationships'
  | 'listRelationshipPatterns'
  | 'analyzeRelationshipPatterns'
  | 'approveRelationshipPattern'
  | 'ignoreRelationshipPattern'
  | 'deleteRelationshipPattern'
  | 'bulkCreateRecords'
  | 'upsertRecords'
  | 'bulkDeleteRecords'
  | 'exportRecords'
  | 'helpAddToClient'
  | 'getQueryBuilderPrompt'
  | 'getSearchQuerySpec'
  | 'setRecord'
  | 'findOneRecord'
  | 'findUniqRecord'
  | 'deleteRecordById'
  | 'propertyValues'
  | 'findProperties'
  | 'findPropertyById'
  | 'deleteProperty'
  | 'findEmbeddingIndexes'
  | 'createEmbeddingIndex'
  | 'deleteEmbeddingIndex'
  | 'getEmbeddingIndexStats'
  | 'upsertEmbeddingVectors'
  | 'listTextIndexes'
  | 'createTextIndex'
  | 'deleteTextIndex'
  | 'listIndexes'
  | 'createIndex'
  | 'deleteIndex'
  | 'textSearch'
  | 'vectorSearch'
  | 'semanticSearch'
  | 'smartSearch'
  | 'searchValues'
  | 'getSchemaSummary'
  | 'resolveNames'
  | 'getJoinCandidates'
  | 'listConnections'
  | 'getConnection'
  | 'syncConnection'
  | 'listImports'
  | 'getImport'
  | 'runSql'

/**
 * The SDK methods each tool calls. A tool built on a RushDB Cloud method (the
 * SDK's `CLOUD_ONLY_METHODS`) is not offered in direct mode; every other tool
 * runs against a standalone engine through the SDK.
 */
export const TOOL_SDK_METHODS: Record<ToolName, string[]> = {
  getSchemaMarkdown: ['ai.getSchemaMarkdown'],
  getSchema: ['ai.getSchema'],
  findLabels: ['labels.find'],
  createRecord: ['records.create'],
  updateRecord: ['records.update'],
  deleteRecord: ['records.deleteById'],
  findRecords: ['records.find'],
  getRecord: ['records.findById'],
  getRecordsByIds: ['records.findById'],
  attachRelation: ['records.attach'],
  detachRelation: ['records.detach'],
  updateRelation: ['relationships.update'],
  findRelationships: ['relationships.find'],
  listRelationshipPatterns: ['relationships.patterns.list'],
  analyzeRelationshipPatterns: ['relationships.patterns.analyze'],
  approveRelationshipPattern: ['relationships.patterns.approve'],
  ignoreRelationshipPattern: ['relationships.patterns.ignore'],
  deleteRelationshipPattern: ['relationships.patterns.delete'],
  bulkCreateRecords: ['records.createMany', 'records.importJson'],
  upsertRecords: ['records.createMany', 'records.importJson'],
  bulkDeleteRecords: ['records.delete'],
  exportRecords: ['records.export'],
  helpAddToClient: [],
  getQueryBuilderPrompt: [],
  getSearchQuerySpec: [],
  setRecord: ['records.set'],
  findOneRecord: ['records.findOne'],
  findUniqRecord: ['records.findUniq'],
  deleteRecordById: ['records.deleteById'],
  propertyValues: ['properties.values'],
  findProperties: ['properties.find'],
  findPropertyById: ['properties.findById'],
  deleteProperty: ['properties.delete'],
  findEmbeddingIndexes: ['ai.indexes.find'],
  createEmbeddingIndex: ['ai.indexes.create'],
  deleteEmbeddingIndex: ['ai.indexes.delete'],
  getEmbeddingIndexStats: ['ai.indexes.stats'],
  upsertEmbeddingVectors: ['ai.indexes.upsertVectors'],
  listTextIndexes: ['textIndexes.find'],
  createTextIndex: ['textIndexes.create'],
  deleteTextIndex: ['textIndexes.delete'],
  listIndexes: ['indexes.find'],
  createIndex: ['indexes.create'],
  deleteIndex: ['indexes.delete'],
  textSearch: ['records.textSearch'],
  vectorSearch: ['records.vectorSearch'],
  semanticSearch: ['records.vectorSearch'],
  smartSearch: ['ai.search'],
  searchValues: ['ai.searchValues'],
  getSchemaSummary: ['ai.getSchemaSummary'],
  resolveNames: ['ai.resolveNames'],
  getJoinCandidates: ['ai.getJoinCandidates'],
  listConnections: ['connections.list'],
  getConnection: ['connections.get'],
  syncConnection: ['connections.sync'],
  listImports: ['imports.list'],
  getImport: ['imports.get'],
  runSql: ['ai.runSql']
}

/** Tools offered in direct mode (against a standalone engine). */
export const DIRECT_ENGINE_TOOL_NAMES = new Set<ToolName>(
  (Object.keys(TOOL_SDK_METHODS) as ToolName[]).filter((tool) =>
    TOOL_SDK_METHODS[tool].every((method) => !isCloudOnlyMethod(method))
  )
)

/**
 * In direct mode these tools work in one form only; the note is appended to
 * their description there.
 */
export const DIRECT_MODE_NOTES: Partial<Record<ToolName, string>> = {
  vectorSearch: ' Standalone engine: pass queryVector; a text query needs RushDB Cloud (managed embeddings).',
  semanticSearch:
    ' Standalone engine: pass queryVector; a text query needs RushDB Cloud (managed embeddings).',
  createEmbeddingIndex:
    ' Standalone engine: only external indexes (sourceType "external" with dimensions); managed indexes need RushDB Cloud.'
}

type SecurityScheme = { type: 'oauth2'; scopes: string[] } | { type: 'noauth' }

type ToolAnnotations = {
  /** True for tools that only retrieve or compute — never write/delete outside ChatGPT. */
  readOnlyHint: boolean
  /** False for tools that only affect RushDB (a bounded target). */
  openWorldHint: boolean
  /** True for tools that can delete, overwrite, or have irreversible side effects. */
  destructiveHint: boolean
  /** True when repeating a call with the same arguments has no further effect. */
  idempotentHint?: boolean
}

type Tool = {
  name: ToolName
  title: string
  description: string
  inputSchema: Schema
  outputSchema: Schema
  annotations: ToolAnnotations
  securitySchemes?: SecurityScheme[]
  _meta?: { securitySchemes?: SecurityScheme[] }
}

// Shared annotation presets
// Overwriting existing data (update, set, upsert, re-sync) counts as destructive.
const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  openWorldHint: false,
  destructiveHint: false,
  idempotentHint: true
}
const WRITE: ToolAnnotations = { readOnlyHint: false, openWorldHint: false, destructiveHint: false }
const IDEMPOTENT_WRITE: ToolAnnotations = { ...WRITE, idempotentHint: true }
const DESTROY: ToolAnnotations = { readOnlyHint: false, openWorldHint: false, destructiveHint: true }
const IDEMPOTENT_DESTROY: ToolAnnotations = { ...DESTROY, idempotentHint: true }

const RECORD_SCHEMA: Schema = {
  type: 'object',
  description: 'A RushDB record containing system fields and user-defined properties.',
  properties: {
    __id: { type: 'string' },
    __label: { type: 'string' },
    __score: { type: 'number' },
    __proptypes: { type: 'object', additionalProperties: true }
  },
  additionalProperties: true
}

const NULLABLE_RECORD_SCHEMA: Schema = { anyOf: [RECORD_SCHEMA, { type: 'null' }] }

// Options shared by bulkCreateRecords and upsertRecords.
const RETURN_RESULT_OPTION: Schema = {
  type: 'boolean',
  description:
    'Return the written records and their ids (default true). Set false for large loads: the result then reports how many rows were written, without ids.'
}
const SKIP_EMPTY_VALUES_OPTION: Schema = {
  type: 'boolean',
  description:
    'When true, empty strings ("") and empty arrays ([]) are treated as unset and not stored. 0 and false are kept. Useful for imports where empty cells mean "no data". Defaults to false.'
}

const CONNECTION_SCHEMA: Schema = {
  type: 'object',
  description: 'A connection to a SaaS tool, custom API or webhook. Credentials are never included.',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    connectorId: { type: 'string' },
    connectorName: { type: 'string' },
    status: { type: 'string', enum: ['draft', 'ready', 'paused', 'needs_reauth'] },
    mode: { type: 'string' },
    scheduleMinutes: { type: ['number', 'null'] },
    nextRunAt: { type: ['string', 'null'] },
    lastRunAt: { type: ['string', 'null'] },
    lastSuccessAt: { type: ['string', 'null'] },
    lastWebhookAt: { type: ['string', 'null'] },
    lastError: { type: ['string', 'null'] },
    activeRunId: { type: ['string', 'null'] },
    streams: { type: 'array', items: { type: 'object', additionalProperties: true } }
  },
  additionalProperties: true
}

const IMPORT_RUN_SCHEMA: Schema = {
  type: 'object',
  description: 'An import run: a file import (kind "file") or a connection sync (kind "sync").',
  properties: {
    id: { type: 'string' },
    kind: { type: 'string', enum: ['file', 'sync'] },
    trigger: { type: 'string' },
    status: { type: 'string' },
    name: { type: ['string', 'null'] },
    connectionId: { type: ['string', 'null'] },
    recordsWritten: { type: 'number' },
    recordsDeleted: { type: 'number' },
    linksCreated: { type: 'number' },
    errorCount: { type: 'number' },
    progress: { type: 'object', additionalProperties: true },
    errorSample: { type: 'array', items: { type: 'object', additionalProperties: true } },
    summary: { anyOf: [{ type: 'object', additionalProperties: true }, { type: 'null' }] },
    error: { type: ['string', 'null'] },
    startedAt: { type: ['string', 'null'] },
    finishedAt: { type: ['string', 'null'] }
  },
  additionalProperties: true
}

const PROPERTY_SCHEMA: Schema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    type: { type: ['string', 'null'] },
    metadata: { type: 'object', additionalProperties: true },
    values: { type: 'array', items: {} }
  },
  additionalProperties: true
}

const EMBEDDING_INDEX_SCHEMA: Schema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    label: { type: 'string' },
    propertyName: { type: 'string' },
    modelKey: { type: 'string' },
    sourceType: { type: 'string', enum: ['managed', 'external'] },
    similarityFunction: { type: 'string', enum: ['cosine', 'euclidean'] },
    dimensions: { type: 'number' },
    vectorPropertyName: { type: 'string' },
    enabled: { type: 'boolean' },
    status: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' }
  },
  additionalProperties: true
}

const RELATIONSHIP_PATTERN_ENDPOINT_SCHEMA: Schema = {
  type: 'object',
  properties: {
    label: { type: 'string' },
    key: { type: 'string' },
    where: { type: 'object', additionalProperties: true }
  },
  required: ['label'],
  additionalProperties: false
}

const RELATIONSHIP_PATTERN_SCHEMA: Schema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    status: { type: 'string', enum: ['suggested', 'approved', 'ignored', 'error'] },
    origin: { type: 'string', enum: ['llm', 'manual'] },
    source: RELATIONSHIP_PATTERN_ENDPOINT_SCHEMA,
    target: RELATIONSHIP_PATTERN_ENDPOINT_SCHEMA,
    direction: { type: 'string', enum: ['in', 'out'] },
    type: { type: 'string' },
    mode: { type: 'string', enum: ['join_pattern', 'retype_existing_relationship'] },
    confidence: { type: 'number' },
    rationale: { type: 'string' },
    sampleMatchCount: { type: 'number' },
    lastAppliedAt: { type: 'string' },
    lastAnalyzedAt: { type: 'string' },
    lastError: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' }
  },
  required: [
    'id',
    'status',
    'origin',
    'source',
    'target',
    'direction',
    'type',
    'mode',
    'confidence',
    'createdAt',
    'updatedAt'
  ],
  additionalProperties: false
}

const RELATIONSHIP_PATTERN_LIST_SCHEMA: Schema = {
  type: 'object',
  properties: {
    patterns: { type: 'array', items: RELATIONSHIP_PATTERN_SCHEMA },
    relationships: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          relationships: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                label: { type: 'string' },
                type: { type: 'string' },
                direction: { type: 'string' }
              },
              required: ['label', 'type', 'direction'],
              additionalProperties: false
            }
          }
        },
        required: ['label', 'relationships'],
        additionalProperties: false
      }
    },
    analysis: {
      type: 'object',
      properties: {
        status: { type: 'string' },
        requestedAt: { type: 'string' },
        notBefore: { type: 'string' },
        lastRunAt: { type: 'string' },
        lastError: { type: 'string' }
      },
      required: ['status'],
      additionalProperties: false
    }
  },
  required: ['patterns', 'relationships'],
  additionalProperties: false
}

const BULK_WRITE_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    ids: { type: 'array', items: { type: 'string' } },
    data: { type: 'array', items: RECORD_SCHEMA },
    total: { type: 'number' }
  },
  required: ['message', 'ids', 'data', 'total'],
  additionalProperties: false
}

const MESSAGE_SCHEMA: Schema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    message: { type: 'string' }
  },
  required: ['success', 'message'],
  additionalProperties: false
}

const CREATE_RECORD_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    id: { type: 'string' },
    message: { type: 'string' },
    record: RECORD_SCHEMA
  },
  required: ['success', 'id', 'message', 'record'],
  additionalProperties: false
}

const WRITE_RECORD_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  properties: {
    success: { type: 'boolean' },
    message: { type: 'string' },
    record: RECORD_SCHEMA
  },
  required: ['success', 'message', 'record'],
  additionalProperties: false
}

// Catalog check (RushDB 3.0.14+): what the query names that the data does not hold,
// with the stored spelling. Absent when nothing is missing or the server predates it.
const CATALOG_WARNINGS_SCHEMA: Schema = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      kind: { type: 'string' },
      label: { type: 'string' },
      labels: { type: 'array', items: { type: 'string' } },
      property: { type: 'string' },
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            label: { type: 'string' },
            property: { type: 'string' },
            reason: { type: 'string' }
          },
          additionalProperties: true
        }
      }
    },
    required: ['kind'],
    additionalProperties: true
  }
}

const RECORDS_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  properties: {
    data: { type: 'array', items: RECORD_SCHEMA },
    total: { type: 'number' },
    warnings: CATALOG_WARNINGS_SCHEMA
  },
  required: ['data', 'total'],
  additionalProperties: true
}

const TEXT_INDEX_SCHEMA: Schema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    label: { type: 'string' },
    property: { type: 'string' },
    consistency: { type: 'string', enum: ['eventual', 'immediate'] },
    status: { type: 'string', enum: ['building', 'ready', 'dropping'] },
    pending: { type: 'number' }
  },
  required: ['name', 'label', 'property', 'status'],
  additionalProperties: true
}

const PROPERTY_INDEX_SCHEMA: Schema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    label: { type: 'string' },
    property: { type: 'string' },
    kind: { type: 'string', enum: ['ordered', 'unique'] },
    unique: { type: 'boolean' },
    status: { type: 'string', enum: ['building', 'ready', 'dropping'] }
  },
  required: ['name', 'label', 'property', 'unique', 'status'],
  additionalProperties: true
}

const outputSchemas = {
  getSchemaMarkdown: {
    type: 'object',
    properties: { markdown: { type: 'string' } },
    required: ['markdown'],
    additionalProperties: false
  },
  getSchema: {
    type: 'object',
    properties: { schema: { type: 'array', items: { type: 'object', additionalProperties: true } } },
    required: ['schema'],
    additionalProperties: false
  },
  findLabels: {
    type: 'object',
    properties: {
      labels: {
        type: 'array',
        items: {
          type: 'object',
          properties: { name: { type: 'string' }, count: { type: 'number' } },
          required: ['name', 'count'],
          additionalProperties: false
        }
      }
    },
    required: ['labels'],
    additionalProperties: false
  },
  createRecord: CREATE_RECORD_OUTPUT_SCHEMA,
  updateRecord: WRITE_RECORD_OUTPUT_SCHEMA,
  deleteRecord: MESSAGE_SCHEMA,
  findRecords: RECORDS_OUTPUT_SCHEMA,
  getRecord: { type: 'object', properties: { record: NULLABLE_RECORD_SCHEMA }, required: ['record'] },
  getRecordsByIds: RECORDS_OUTPUT_SCHEMA,
  attachRelation: MESSAGE_SCHEMA,
  detachRelation: MESSAGE_SCHEMA,
  updateRelation: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      message: { type: 'string' },
      updated: { type: 'number' }
    },
    required: ['success', 'message', 'updated'],
    additionalProperties: false
  },
  findRelationships: {
    type: 'object',
    properties: {
      relationships: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            sourceId: { type: 'string' },
            sourceLabel: { type: 'string' },
            targetId: { type: 'string' },
            targetLabel: { type: 'string' },
            type: { type: 'string' },
            direction: { type: 'string' },
            properties: { type: 'object', additionalProperties: true }
          },
          additionalProperties: true
        }
      }
    },
    required: ['relationships'],
    additionalProperties: false
  },
  listRelationshipPatterns: RELATIONSHIP_PATTERN_LIST_SCHEMA,
  analyzeRelationshipPatterns: {
    type: 'object',
    properties: { queued: { type: 'boolean' }, estimatedCredits: { type: 'number' } },
    required: ['queued'],
    additionalProperties: false
  },
  approveRelationshipPattern: {
    type: 'object',
    properties: { pattern: { anyOf: [RELATIONSHIP_PATTERN_SCHEMA, { type: 'null' }] } },
    required: ['pattern'],
    additionalProperties: false
  },
  ignoreRelationshipPattern: {
    type: 'object',
    properties: { pattern: { anyOf: [RELATIONSHIP_PATTERN_SCHEMA, { type: 'null' }] } },
    required: ['pattern'],
    additionalProperties: false
  },
  deleteRelationshipPattern: {
    type: 'object',
    properties: { deleted: { type: 'boolean' } },
    required: ['deleted'],
    additionalProperties: false
  },
  bulkCreateRecords: BULK_WRITE_OUTPUT_SCHEMA,
  upsertRecords: BULK_WRITE_OUTPUT_SCHEMA,
  bulkDeleteRecords: MESSAGE_SCHEMA,
  exportRecords: {
    type: 'object',
    properties: {
      csv: { type: 'string' },
      dateTime: { type: 'string' },
      message: { type: 'string' }
    },
    required: ['csv', 'dateTime', 'message'],
    additionalProperties: false
  },
  helpAddToClient: {
    type: 'object',
    properties: { instructions: { type: 'string' } },
    required: ['instructions'],
    additionalProperties: false
  },
  getQueryBuilderPrompt: {
    type: 'object',
    properties: { prompt: { type: 'string' } },
    required: ['prompt'],
    additionalProperties: false
  },
  getSearchQuerySpec: {
    type: 'object',
    properties: { spec: { type: 'string' } },
    required: ['spec'],
    additionalProperties: false
  },
  setRecord: WRITE_RECORD_OUTPUT_SCHEMA,
  findOneRecord: { type: 'object', properties: { record: NULLABLE_RECORD_SCHEMA }, required: ['record'] },
  findUniqRecord: { type: 'object', properties: { record: NULLABLE_RECORD_SCHEMA }, required: ['record'] },
  deleteRecordById: MESSAGE_SCHEMA,
  propertyValues: {
    type: 'object',
    properties: {
      propertyValues: { anyOf: [PROPERTY_SCHEMA, { type: 'null' }] },
      warnings: CATALOG_WARNINGS_SCHEMA
    },
    required: ['propertyValues'],
    additionalProperties: false
  },
  findProperties: {
    type: 'object',
    properties: { properties: { type: 'array', items: PROPERTY_SCHEMA } },
    required: ['properties'],
    additionalProperties: false
  },
  findPropertyById: {
    type: 'object',
    properties: { property: { anyOf: [PROPERTY_SCHEMA, { type: 'null' }] } },
    required: ['property'],
    additionalProperties: false
  },
  deleteProperty: {
    type: 'object',
    properties: {
      success: { type: 'boolean' },
      message: { type: 'string' },
      property: PROPERTY_SCHEMA
    },
    required: ['success', 'message', 'property'],
    additionalProperties: false
  },
  findEmbeddingIndexes: {
    type: 'object',
    properties: { indexes: { type: 'array', items: EMBEDDING_INDEX_SCHEMA } },
    required: ['indexes'],
    additionalProperties: false
  },
  createEmbeddingIndex: {
    type: 'object',
    properties: { index: { anyOf: [EMBEDDING_INDEX_SCHEMA, { type: 'null' }] } },
    required: ['index'],
    additionalProperties: false
  },
  upsertEmbeddingVectors: {
    type: 'object',
    properties: {
      result: {
        anyOf: [
          {
            type: 'object',
            properties: {
              updated: { type: 'number' },
              requested: { type: 'number' }
            },
            required: ['updated', 'requested'],
            additionalProperties: true
          },
          { type: 'null' }
        ]
      }
    },
    required: ['result'],
    additionalProperties: false
  },
  deleteEmbeddingIndex: {
    type: 'object',
    properties: {
      result: {
        anyOf: [
          {
            type: 'object',
            properties: { deleted: { type: 'boolean' } },
            required: ['deleted'],
            additionalProperties: true
          },
          { type: 'null' }
        ]
      }
    },
    required: ['result'],
    additionalProperties: false
  },
  getEmbeddingIndexStats: {
    type: 'object',
    properties: {
      stats: {
        anyOf: [
          {
            type: 'object',
            properties: { totalRecords: { type: 'number' }, indexedRecords: { type: 'number' } },
            additionalProperties: true
          },
          { type: 'null' }
        ]
      }
    },
    required: ['stats'],
    additionalProperties: false
  },
  listTextIndexes: {
    type: 'object',
    properties: { indexes: { type: 'array', items: TEXT_INDEX_SCHEMA } },
    required: ['indexes'],
    additionalProperties: false
  },
  createTextIndex: {
    type: 'object',
    properties: { index: TEXT_INDEX_SCHEMA },
    required: ['index'],
    additionalProperties: false
  },
  deleteTextIndex: {
    type: 'object',
    properties: { deleted: { type: 'boolean' } },
    required: ['deleted'],
    additionalProperties: false
  },
  listIndexes: {
    type: 'object',
    properties: { indexes: { type: 'array', items: PROPERTY_INDEX_SCHEMA } },
    required: ['indexes'],
    additionalProperties: false
  },
  createIndex: {
    type: 'object',
    properties: { index: PROPERTY_INDEX_SCHEMA },
    required: ['index'],
    additionalProperties: false
  },
  deleteIndex: {
    type: 'object',
    properties: { deleted: { type: 'boolean' } },
    required: ['deleted'],
    additionalProperties: false
  },
  textSearch: RECORDS_OUTPUT_SCHEMA,
  vectorSearch: RECORDS_OUTPUT_SCHEMA,
  semanticSearch: RECORDS_OUTPUT_SCHEMA,
  runSql: {
    type: 'object',
    properties: {
      columns: { type: 'array', items: { type: 'string' } },
      rows: { type: 'array', items: { type: 'array' } },
      skip: { type: 'number' },
      hasMore: { type: 'boolean' },
      warnings: { type: 'array', items: { type: 'object', additionalProperties: true } }
    },
    required: ['columns', 'rows', 'skip', 'hasMore'],
    additionalProperties: false
  },
  smartSearch: {
    type: 'object',
    properties: {
      data: { type: 'array', items: RECORD_SCHEMA },
      total: { type: 'number' },
      sql: { type: 'string' },
      name: { type: 'string' },
      warnings: { type: 'array', items: { type: 'string' } }
    },
    required: ['data', 'total', 'sql', 'warnings'],
    additionalProperties: false
  },
  searchValues: {
    type: 'object',
    properties: {
      searchValues: {
        anyOf: [
          {
            type: 'object',
            properties: {
              matches: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    property: { type: 'string' },
                    value: {},
                    count: { type: 'number' }
                  },
                  required: ['label', 'property', 'value', 'count'],
                  additionalProperties: true
                }
              },
              total: { type: 'number' },
              skipped: { type: 'array', items: { type: 'string' } }
            },
            required: ['matches', 'total'],
            additionalProperties: true
          },
          { type: 'null' }
        ]
      }
    },
    required: ['searchValues'],
    additionalProperties: false
  },
  getSchemaSummary: {
    type: 'object',
    properties: { labels: { type: 'array', items: { type: 'object', additionalProperties: true } } },
    required: ['labels'],
    additionalProperties: false
  },
  resolveNames: {
    type: 'object',
    properties: {
      names: {
        type: 'array',
        items: {
          type: 'object',
          properties: { label: { type: 'string' }, property: { type: 'string' }, score: { type: 'number' } },
          required: ['label', 'score'],
          additionalProperties: true
        }
      }
    },
    required: ['names'],
    additionalProperties: false
  },
  getJoinCandidates: {
    type: 'object',
    properties: { candidates: { type: 'array', items: { type: 'object', additionalProperties: true } } },
    required: ['candidates'],
    additionalProperties: false
  },
  listConnections: {
    type: 'object',
    properties: { connections: { type: 'array', items: CONNECTION_SCHEMA } },
    required: ['connections'],
    additionalProperties: false
  },
  getConnection: {
    type: 'object',
    properties: { connection: { anyOf: [CONNECTION_SCHEMA, { type: 'null' }] } },
    required: ['connection'],
    additionalProperties: false
  },
  syncConnection: {
    type: 'object',
    properties: { run: IMPORT_RUN_SCHEMA },
    required: ['run'],
    additionalProperties: false
  },
  listImports: {
    type: 'object',
    properties: { imports: { type: 'array', items: IMPORT_RUN_SCHEMA }, total: { type: 'number' } },
    required: ['imports', 'total'],
    additionalProperties: false
  },
  getImport: {
    type: 'object',
    properties: { import: { anyOf: [IMPORT_RUN_SCHEMA, { type: 'null' }] } },
    required: ['import'],
    additionalProperties: false
  }
} satisfies Record<ToolName, Schema>

// Every call needs a bearer token (POST /mcp returns 401 without one), so no
// tool advertises noauth.
const READ_SCHEMES: SecurityScheme[] = [{ type: 'oauth2', scopes: ['records:read'] }]
const WRITE_SCHEMES: SecurityScheme[] = [{ type: 'oauth2', scopes: ['records:write'] }]

/**
 * Granted scopes plus the ones they imply: records:write includes records:read,
 * as on the REST API, where a write-level key passes every read route.
 */
export function impliedScopes(scopes: string[]): string[] {
  if (scopes.includes('records:write') && !scopes.includes('records:read')) {
    return [...scopes, 'records:read']
  }
  return scopes
}

/**
 * Whether a tool is callable with the given granted scopes.
 * Security schemes are alternatives: the tool is allowed if any scheme is
 * satisfied (noauth always is; oauth2 requires all of its scopes granted,
 * after impliedScopes, so records:write also allows the read tools).
 * Untagged tools are allowed — the backend enforces authorization regardless.
 */
export function isToolAllowedForScopes(tool: Tool, scopes: string[]): boolean {
  const schemes = tool.securitySchemes
  if (!schemes || schemes.length === 0) return true
  const granted = impliedScopes(scopes)
  return schemes.some((s) => s.type === 'noauth' || s.scopes.every((scope) => granted.includes(scope)))
}

export const tools: Tool[] = (
  [
    {
      name: 'getSchemaMarkdown',
      title: 'Get schema (Markdown)',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'STEP 0 — call this ONCE at the start of every conversation before constructing any query. ' +
        'Returns the complete graph schema as compact Markdown: all labels with record counts, ' +
        'all properties per label with their type and value ranges (min/max for numbers, dates and times, ' +
        'sample values for strings/booleans; array properties render as type[]), and all cross-label relationships with direction and edge property summaries. ' +
        'The Properties table includes a "Semantic Search" column: properties with an embedding index show ' +
        '`sourceType similarityFunction dimensionsd [status]` (e.g. `managed cosine 1536d [ready]`); ' +
        'others show `—`. A non-`—` value means the property is queryable with aiSemanticSearch. ' +
        'This single call replaces the need for separate findLabels + findProperties + findRelationships ' +
        'discovery calls. Use the result to determine exact label names (case-sensitive), field names, ' +
        'field types, and relationship patterns before building any findRecords query. ' +
        'Optionally pass `labels` array to narrow the output to specific labels. ' +
        'Pass `force: true` to bypass the 1-hour schema cache and force a fresh recalculation.',
      inputSchema: {
        type: 'object',
        properties: {
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional: scope schema to specific labels only. Leave empty to get all labels.'
          },
          force: {
            type: 'boolean',
            description: 'Pass true to bypass the 1-hour schema cache and force a fresh recalculation.'
          },
          dialect: {
            type: 'string',
            enum: ['sql', 'searchQuery'],
            description:
              'sql (the default when runSql is listed) leads with how to query the project in SQL; searchQuery adds the property ids the SearchQuery tools use.'
          }
        },
        required: []
      }
    },
    {
      name: 'getSchema',
      title: 'Get schema',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Returns the same graph schema as getSchemaMarkdown but as structured JSON. ' +
        'Each item has: label (string), count (number), properties (array with id, name, type, optional isArray, ' +
        'recordsCount (number of records that carry this property), ' +
        'min/max for numbers, dates and times, values[] for strings/booleans, and an optional vectorIndexes array), ' +
        'and relationships (array with label, type, direction: in|out, count, and optional edge properties). ' +
        'vectorIndexes is non-empty when one or more embedding indexes exist for that property; ' +
        'each entry has: id, sourceType (managed|external), similarityFunction (cosine|euclidean), ' +
        'dimensions (number), status (pending|indexing|ready|error), modelKey. ' +
        'A non-empty vectorIndexes means the property is queryable with aiSemanticSearch. ' +
        'Use this when you need property `id` values to pass to propertyValues for deeper drill-down. ' +
        'For initial schema orientation, getSchemaMarkdown uses fewer tokens. ' +
        'Pass `force: true` to bypass the 1-hour schema cache and force a fresh recalculation.',
      inputSchema: {
        type: 'object',
        properties: {
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional: scope schema to specific labels only. Leave empty to get all labels.'
          },
          force: {
            type: 'boolean',
            description: 'Pass true to bypass the 1-hour schema cache and force a fresh recalculation.'
          }
        },
        required: []
      }
    },
    {
      name: 'findLabels',
      title: 'Find labels',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List or filter available record types (labels) and their counts. ' +
        'IMPORTANT: getSchemaMarkdown already returns ALL label names in STEP 0 — do NOT call findLabels as a substitute for it. ' +
        'Only call findLabels when you need label counts after applying record-scoped predicates, or getSchemaMarkdown was not called yet. ' +
        'Call with no arguments to list all labels. ' +
        '`where` is applied to Records, not label metadata; use getSchemaMarkdown to search label names. ' +
        'Returns objects with name (case-sensitive — use exact casing in all subsequent calls) and count (number of matching records). ' +
        'Pick the best matching label by: exact match > starts-with > substring > semantic similarity, preferring higher count on ties. ' +
        'State your label assumption briefly ("using DEAL for \'deals\'") and proceed without asking.',
      inputSchema: {
        type: 'object',
        properties: {
          where: {
            type: 'object',
            description: 'Record-scoped filter conditions applied before label counts are returned.'
          },
          limit: { type: 'number', description: 'Maximum number of labels to return' },
          skip: { type: 'number', description: 'Number of labels to skip' },
          orderBy: {
            type: 'object',
            description: 'Sorting configuration: key = field, value = asc|desc',
            additionalProperties: { type: 'string', enum: ['asc', 'desc'] }
          }
        },
        required: []
      }
    },
    {
      name: 'createRecord',
      title: 'Create record',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Create one new record. Create-only: it never changes or deletes an existing record. ' +
        'data must be flat (values are strings, numbers, booleans, null or arrays of them); for nested JSON, which becomes linked records, use bulkCreateRecords. ' +
        'Use the exact label casing returned by findLabels. ' +
        'To update a record that matches on some fields (upsert), use upsertRecords.',

      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Label for the record' },
          data: { type: 'object', description: 'The record data to insert' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic creation' }
        },
        required: ['label', 'data']
      }
    },
    {
      name: 'updateRecord',
      title: 'Update record',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Partially update a record — only fields present in data are changed; all other existing fields are preserved. ' +
        'Use setRecord instead if you want to replace all fields. ' +
        'Requires recordId: retrieve it first with findRecords or getRecord if not already known.',

      inputSchema: {
        type: 'object',
        properties: {
          recordId: { type: 'string', description: 'ID of the record to update' },
          label: { type: 'string', description: 'Label for the record' },
          data: { type: 'object', description: 'The updated (partial) record data' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic update' }
        },
        required: ['recordId', 'label', 'data']
      }
    },
    {
      name: 'deleteRecord',
      title: 'Delete record',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Delete a single record by ID. Irreversible. ' +
        'Always confirm with the user before calling. Use findRecords to preview the record first.',

      inputSchema: {
        type: 'object',
        properties: {
          recordId: { type: 'string', description: 'ID of the record to delete' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic deletion' }
        },
        required: ['recordId']
      }
    },
    {
      name: 'findRecords',
      title: 'Find records',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Primary read/query/list/search tool for records. Use findRecords to find records, search records, list records, retrieve matching records, filter records, or answer questions from data. ' +
        'Use this instead of exportRecords unless the user explicitly asks for CSV/export/download. ' +
        'Search records with a structured SearchQuery. ' +
        'BEFORE building any query with dates, metrics, groupBy, relationship traversal, or vector search — call getSearchQuerySpec to load the complete syntax reference. ' +
        'INTENT: metrics/analytics request (count/total/sum/avg/breakdown/top N by metric) → MUST include select + groupBy. NEVER fetch raw records to count/sum manually. ' +
        'RESPONSE: { data:[...records], total:N, warnings? } — for simple "how many" read total directly; no count select needed. ' +
        'warnings (catalog check) lists labels, properties or compared texts the data does not hold, with the stored spelling or the property that stores the text: ' +
        're-run with the suggestion instead of answering "nothing found". ' +
        'HARD RULES: ' +
        '(1) NEVER set limit when select is present — restricts the record scan and produces mathematically wrong results. Omit limit for all metrics queries. ' +
        '(2) labels contains root records only; put related labels inside where traversal blocks with $alias when referenced. ' +
        '(3) groupBy never accepts alias-only values like "$record"; use "$record.name" or a select key. ' +
        '(4) Ambiguous/incomplete named references should use $contains on a display property confirmed via schema discovery, not exact equality. ' +
        '(5) Related-count rankings keep the requested parent/entity as root; count the related alias and order desc for most/more or asc for least/less/fewer.',

      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Filter by record labels' },
          where: {
            type: 'object',
            description:
              'Filter conditions. Field names must match exactly what findProperties/getSchemaMarkdown returns. ' +
              'Exact match can be field: value or field: { $eq: value }. ' +
              'For incomplete named references, prefer $contains on a display property confirmed via schema discovery instead of exact equality. ' +
              'For the complete operator reference (string/number/boolean/dates and times/points with $within/vector/$eq/$exists/$type/logical/$alias/$relation incl. multihop hops/$cycle/$id) call getSearchQuerySpec.'
          },
          limit: {
            type: 'number',
            description:
              'Max records for listing queries (default 10, max 1000). ' +
              'NEVER set when select is present — restricts the scan and produces wrong results.',
            default: 10
          },
          skip: { type: 'number', description: 'Number of records to skip', default: 0 },
          orderBy: {
            type: 'object',
            description:
              'Sorting configuration: key = field, value = asc|desc. For a point field, { $distance: <GeoJSON Point> } sorts nearest first (RushDB 3.0.14+).',
            additionalProperties: {
              anyOf: [
                { type: 'string', enum: ['asc', 'desc'] },
                {
                  type: 'object',
                  properties: { $distance: { type: 'object', description: 'GeoJSON Point, longitude first' } },
                  required: ['$distance']
                }
              ]
            }
          },
          select: {
            type: 'object',
            description:
              'Map of output-key → select expression. Supports: $sum, $avg, $min, $max, $count, $collect, $timeBucket, math, and references. ' +
              'See getSearchQuerySpec for full select/groupBy/collect/timeBucket reference.'
          },
          groupBy: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Two modes: (A) Dimensional — "$alias.propertyName" strings, one row per distinct value; ' +
              '(B) Self-group — select key names, collapses to one row. ' +
              'Do not use alias-only values such as "$record" or "$related". Call getSearchQuerySpec for full reference.'
          },
          check: {
            type: 'string',
            enum: ['warn', 'strict', 'off'],
            description:
              'Catalog check (RushDB 3.0.14+). Leave unset: the server warns by default and older servers do not know it. ' +
              '"strict" refuses a query naming a label, property or text no record holds, with the stored spelling; "off" skips the check.'
          }
        },
        required: []
      }
    },
    {
      name: 'getRecord',
      title: 'Get record',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Fetch a single record by its ID. Use when you already have the ID from a previous findRecords or findOneRecord call.',

      inputSchema: {
        type: 'object',
        properties: { recordId: { type: 'string', description: 'ID of the record to retrieve' } },
        required: ['recordId']
      }
    },
    {
      name: 'getRecordsByIds',
      title: 'Get records by IDs',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Fetch multiple records by their IDs in one call. Use after collecting IDs from a findRecords query.',

      inputSchema: {
        type: 'object',
        properties: {
          recordIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'Array of record IDs to retrieve'
          }
        },
        required: ['recordIds']
      }
    },
    {
      name: 'attachRelation',
      title: 'Attach relationship',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Create a directed or bidirectional relationship between records. ' +
        'sourceId and targetId/targetIds must already exist — use findRecords to resolve records by name/attribute first.',

      inputSchema: {
        type: 'object',
        properties: {
          sourceId: { type: 'string', description: 'ID of the source record' },
          targetId: {
            type: 'string',
            description: 'ID of one target record (deprecated if targetIds provided)'
          },
          targetIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'IDs of multiple target records'
          },
          relationType: { type: 'string', description: 'Type of the relationship' },
          direction: {
            type: 'string',
            enum: ['outgoing', 'incoming', 'bidirectional'],
            description: 'Direction of the relationship',
            default: 'outgoing'
          },
          properties: {
            type: 'object',
            description:
              'Optional user-defined properties to store on the relationship edge. Reserved RushDB/internal keys are rejected.',
            additionalProperties: true
          },
          transactionId: {
            type: 'string',
            description: 'Optional transaction ID for atomic relation creation'
          }
        },
        required: ['sourceId']
      }
    },
    {
      name: 'updateRelation',
      title: 'Update relationships',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Change the properties of existing relationships of one type between a record and target records: ' +
        '`set` writes values (null stores an explicit null), `unset` removes properties. ' +
        'Pairs without such a relationship are skipped; `updated` counts the relationships changed. ' +
        'Not available inside a transaction. ' +
        'Use findRelationships first to confirm the relationship type, direction and current properties.',

      inputSchema: {
        type: 'object',
        properties: {
          sourceId: { type: 'string', description: 'ID of the source record' },
          targetId: {
            type: 'string',
            description: 'ID of one target record (deprecated if targetIds provided)'
          },
          targetIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'IDs of multiple target records'
          },
          relationType: { type: 'string', description: 'Type of the relationships to update' },
          direction: {
            type: 'string',
            enum: ['outgoing', 'incoming'],
            description: 'outgoing: source → target (default); incoming: target → source',
            default: 'outgoing'
          },
          set: {
            type: 'object',
            description:
              'Properties to write on the relationships. Scalars or arrays of one scalar type; reserved RushDB/internal keys are rejected.',
            additionalProperties: true
          },
          unset: {
            type: 'array',
            items: { type: 'string' },
            description: 'Names of properties to remove from the relationships'
          },
          types: {
            type: 'object',
            description:
              'Type of `set` properties whose JSON form is ambiguous, e.g. { "since": "datetime" } stores an ISO 8601 string as a datetime. ' +
              'Relationship values are never inferred, so name the type for dates and times. date, localdatetime, localtime, duration and point need RushDB 3.0.14+. Every name must also be in `set`.',
            additionalProperties: {
              type: 'string',
              enum: ['string', 'number', 'boolean', 'datetime', 'date', 'localdatetime', 'localtime', 'duration', 'point']
            }
          }
        },
        required: ['sourceId', 'relationType']
      }
    },
    {
      name: 'detachRelation',
      title: 'Detach relationships',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Remove the relationships between a record and target records. ' +
        'Without relationType it removes relationships of every type; with direction "bidirectional" it removes them both ways. ' +
        'Not available inside a transaction. ' +
        'Use findRelationships to inspect existing relationships and confirm the correct type/direction before detaching.',

      inputSchema: {
        type: 'object',
        properties: {
          sourceId: { type: 'string', description: 'ID of the source record' },
          targetId: {
            type: 'string',
            description: 'ID of one target record (deprecated if targetIds provided)'
          },
          targetIds: {
            type: 'array',
            items: { type: 'string' },
            description: 'IDs of multiple target records'
          },
          relationType: {
            type: 'string',
            description: 'Type of the relationship to remove; omit to remove every type'
          },
          direction: {
            type: 'string',
            enum: ['outgoing', 'incoming', 'bidirectional'],
            description: 'Direction of the relationship',
            default: 'outgoing'
          }
        },
        required: ['sourceId']
      }
    },
    {
      name: 'findRelationships',
      title: 'Find relationships',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Discover and traverse relationships between records. Use this tool in two scenarios: ' +
        '(1) Multi-hop path discovery — fetch a sample record ID, then call findRelationships with source.where or target.where containing that ID to reveal adjacent labels; repeat to trace the full path before building a nested findRecords where clause. ' +
        '(2) Edge filtering — where applies to relationship type/properties; use source/target for endpoint record predicates. ' +
        'Does NOT support select or groupBy — use findRecords for metrics/analytics across related labels.',

      inputSchema: {
        type: 'object',
        properties: {
          where: {
            type: 'object',
            description:
              'Relationship-edge predicates. `type` filters the relationship type; other fields filter relationship properties.'
          },
          source: {
            type: 'object',
            description: 'Optional source endpoint filter: labels and/or record-scoped where predicates.',
            properties: {
              labels: { type: 'array', items: { type: 'string' } },
              where: { type: 'object', additionalProperties: true }
            },
            additionalProperties: false
          },
          target: {
            type: 'object',
            description: 'Optional target endpoint filter: labels and/or record-scoped where predicates.',
            properties: {
              labels: { type: 'array', items: { type: 'string' } },
              where: { type: 'object', additionalProperties: true }
            },
            additionalProperties: false
          },
          limit: { type: 'number', description: 'Maximum number of relationships to return', default: 10 },
          skip: { type: 'number', description: 'Number of relationships to skip', default: 0 },
          orderBy: {
            type: 'object',
            description: 'Sorting configuration: key = field, value = asc|desc',
            additionalProperties: { type: 'string', enum: ['asc', 'desc'] }
          }
        },
        required: []
      }
    },
    {
      name: 'listRelationshipPatterns',
      title: 'List relationship patterns',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List inferred relationship patterns for the current project. ' +
        'Returns suggestions and their lifecycle status, current schema relationship summaries, and the latest analysis status. ' +
        'Use this before approving, ignoring, or deleting a relationship pattern.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'analyzeRelationshipPatterns',
      title: 'Analyze relationship patterns',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Queue schema analysis to generate relationship pattern suggestions for the current project. ' +
        'It only writes suggestions; records and relationships are not changed until a pattern is approved. ' +
        'The analysis calls an LLM: on RushDB Cloud it uses AI credits (the result gives estimatedCredits). ' +
        'Poll listRelationshipPatterns to inspect completion status and suggestions.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'approveRelationshipPattern',
      title: 'Approve relationship pattern',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Approve one suggested relationship pattern and link the records it matches. Record properties are never changed. ' +
        'What gets written depends on the pattern mode: "join_pattern" creates a relationship of the pattern type between every source and target record whose keys match ' +
        '(one per matching pair; the count is not capped) and replaces default-type links between those pairs; ' +
        '"retype_existing_relationship" changes the type of the existing default relationships between the two labels. ' +
        'The pattern then stays approved, so records written later are linked the same way. ' +
        'Linking runs in the background: the result is the pattern with status "approved"; listRelationshipPatterns shows lastAppliedAt and sampleMatchCount (relationships written) once done, or lastError. ' +
        'Approving an approved pattern again changes nothing. deleteRelationshipPattern with deleteExisting removes the links it made, but does not restore the default links it replaced. ' +
        'Call listRelationshipPatterns first and confirm the source, target, direction, type and mode with the user.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'ID of a suggested pattern from listRelationshipPatterns.' }
        },
        required: ['id']
      }
    },
    {
      name: 'ignoreRelationshipPattern',
      title: 'Ignore relationship pattern',
      annotations: IDEMPOTENT_WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Ignore a suggested relationship pattern without applying it. ' +
        'Call listRelationshipPatterns first so the user can review the inferred pattern.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'ID of the suggested relationship pattern to ignore.' }
        },
        required: ['id']
      }
    },
    {
      name: 'deleteRelationshipPattern',
      title: 'Delete relationship pattern',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Delete a saved relationship pattern. Irreversible. Confirm with the user before calling. ' +
        'When deleteExisting is true, relationships previously materialized by this pattern are also removed.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'ID of the relationship pattern to delete.' },
          deleteExisting: {
            type: 'boolean',
            description: 'Also remove relationships previously materialized by this pattern.'
          }
        },
        required: ['id']
      }
    },
    {
      name: 'bulkCreateRecords',
      title: 'Create records in bulk',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Insert multiple new records of the same label in one call. Create-only: it never changes or deletes existing records. ' +
        'Nested objects become new linked records. To update records that match on some fields (upsert), use upsertRecords. ' +
        'Use the exact label casing returned by findLabels. ' +
        'Large calls are sent in batches of 5,000 flat rows (10,000 nested documents, at most about 8 MB each). Batches are not atomic without a transactionId: ' +
        'if one fails, the error names the batches that committed, the one that failed and those not sent, with row ranges; resend only the uncommitted rows.',

      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Label for all records' },
          data: { type: 'array', items: { type: 'object' }, description: 'Array of record data to insert' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic bulk creation' },
          options: {
            type: 'object',
            description: 'Optional bulk creation options',
            properties: {
              returnResult: RETURN_RESULT_OPTION,
              skipEmptyValues: SKIP_EMPTY_VALUES_OPTION
            },
            required: []
          }
        },
        required: ['label', 'data']
      }
    },
    {
      name: 'upsertRecords',
      title: 'Upsert records',
      // Not idempotent: a repeat can add records (rows without their mergeBy
      // fields, nested children) and with "append" rewrites the given fields again.
      annotations: { ...DESTROY, idempotentHint: false },
      securitySchemes: WRITE_SCHEMES,
      description:
        'Create or update records of one label, matched on the mergeBy fields. ' +
        'A row that matches an existing record changes it in place: "append" (default) overwrites the given fields and keeps the others; ' +
        '"rewrite" also deletes the fields the row does not give. A row with no match creates a new record. ' +
        'Overwrites existing data: confirm with the user first, and use createRecord / bulkCreateRecords when nothing should change. ' +
        'Same batching as bulkCreateRecords (5,000 flat rows, 10,000 nested documents per request; not atomic without a transactionId).',
      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Label for all records' },
          data: {
            type: 'array',
            items: { type: 'object' },
            description: 'Rows to create or update. Pass one row to upsert a single record.'
          },
          mergeBy: {
            type: 'array',
            items: { type: 'string' },
            description:
              'Fields that identify an existing record, e.g. ["email"]. An empty array matches on every key of each row.'
          },
          mergeStrategy: {
            type: 'string',
            enum: ['append', 'rewrite'],
            description:
              '"append" (default) overwrites the given fields and keeps the rest; "rewrite" replaces the whole record with the row.'
          },
          transactionId: { type: 'string', description: 'Optional transaction ID for an atomic upsert' },
          options: {
            type: 'object',
            description: 'Optional upsert options',
            properties: {
              returnResult: RETURN_RESULT_OPTION,
              skipEmptyValues: SKIP_EMPTY_VALUES_OPTION
            },
            required: []
          }
        },
        required: ['label', 'data', 'mergeBy']
      }
    },
    {
      name: 'bulkDeleteRecords',
      title: 'Delete records in bulk',
      annotations: DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Delete all records matching a query. IRREVERSIBLE and potentially high-impact. ' +
        'REQUIRED: always call findRecords with the same labels+where first to show the user a preview, then ask for explicit confirmation before calling this tool.',

      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Filter by record labels' },
          where: { type: 'object', description: 'Search conditions for records to delete' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic bulk deletion' },
          check: {
            type: 'string',
            enum: ['warn', 'strict', 'off'],
            description:
              'Catalog check (RushDB 3.0.14+). "strict" refuses the delete when where names a property or text no record holds; ' +
              'use it when where has $ne/$nin/$not, where a misspelled value would match (and delete) every record. Leave unset on older servers.'
          }
        },
        required: ['where']
      }
    },
    {
      name: 'exportRecords',
      title: 'Export records to CSV',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Export matching records as a CSV file only when the user explicitly asks to export/download CSV. ' +
        'For normal reading, answering, listing, searching, or inspecting records, use findRecords instead. ' +
        'Accepts the same labels/where/orderBy filters as findRecords. ' +
        'Call findProperties first to know available field names if constructing a where filter.',

      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Filter by record labels' },
          where: { type: 'object', description: 'Search conditions for records to export' },
          limit: { type: 'number', description: 'Maximum number of records to export' },
          orderBy: {
            type: 'object',
            description: 'Sorting configuration for export',
            additionalProperties: { type: 'string', enum: ['asc', 'desc'] }
          }
        },
        required: []
      }
    },
    {
      name: 'helpAddToClient',
      title: 'Help adding RushDB to a client',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description: 'Help the user add the RushDB MCP server to their MCP client',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'getQueryBuilderPrompt',
      title: 'Get query builder prompt',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Return the RushDB system prompt. Use this if your MCP client does not support the Prompts API.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'getSearchQuerySpec',
      title: 'Get search query spec',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'The RushDB SearchQuery specification, one section at a time. ' +
        'Call it first with no arguments: it returns a short table of contents (§0–§14) saying what each section covers and when to read it. ' +
        'Then request only the sections your query needs with `section` (a number, or a slug such as "where", "select", "groupby", "collect", "relationships", "examples"). ' +
        'Covers: all WHERE operators (string/number/boolean, date/time/duration types, points with $within and $distance ordering, component objects/vector/$exists/$type), ' +
        'relationship traversal ($alias/$relation with variable-length hops/$cycle/$id), logical grouping ($and/$or/$not/$nor/$xor), ' +
        'select functions ($sum/$avg/$min/$max/$count/$collect/$timeBucket), both groupBy modes, late ordering, COLLECT nesting, limit rules, ' +
        'enum normalization, a validation checklist and annotated examples. ' +
        'CALL THIS before building any findRecords query that involves dates, metrics, groupBy, relationship traversal, or vector search. ' +
        'Do not guess operator syntax — use this spec as the source of truth. ' +
        '`section: "all"` returns the whole text (about 46 KB), which some clients truncate; prefer sections.',
      inputSchema: {
        type: 'object',
        properties: {
          section: {
            type: 'string',
            description:
              'Optional. Omit for the table of contents. A section number as a string ("3"), a slug ("where", "select", "groupby", "collect", "limit", "relationships", "checklist", "examples"), or "all" for the full text.'
          }
        },
        required: []
      }
    },
    {
      name: 'setRecord',
      title: 'Replace record',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Replace ALL fields of a record with the provided data object — any existing fields not in data are deleted. ' +
        'Use updateRecord instead for partial/merge updates that preserve unspecified fields.',

      inputSchema: {
        type: 'object',
        properties: {
          recordId: { type: 'string', description: 'ID of the record to set' },
          label: { type: 'string', description: 'Label for the record' },
          data: { type: 'object', description: 'The new record data to set' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic set' }
        },
        required: ['recordId', 'label', 'data']
      }
    },
    {
      name: 'findOneRecord',
      title: 'Find one record',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Return the first record matching the query — useful for entity resolution probes. ' +
        'Call with where: { <nameField>: { $contains: "..." } } and a small limit to resolve a named entity to its ID before using it in a relationship filter. ' +
        'Prefer this over findRecords when you need exactly one representative match rather than a full list.',

      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Filter by record labels' },
          where: { type: 'object', description: 'Search conditions for finding the record' }
        },
        required: []
      }
    },
    {
      name: 'findUniqRecord',
      title: 'Find unique record',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Return the single record that uniquely matches the query — throws if zero or more than one record matches. ' +
        'Use for unique-key lookups (email, code, slug) where exactly one result is expected. ' +
        'Use findOneRecord instead when you only want the first match and duplicates are acceptable.',

      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Filter by record labels' },
          where: { type: 'object', description: 'Search conditions for finding the unique record' }
        },
        required: []
      }
    },
    {
      name: 'deleteRecordById',
      title: 'Delete record by ID',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Delete a single record by ID. Irreversible. ' +
        'Always confirm with the user before calling. Use getRecord to preview the record if needed.',

      inputSchema: {
        type: 'object',
        properties: {
          recordId: { type: 'string', description: 'ID of the record to delete' },
          transactionId: { type: 'string', description: 'Optional transaction ID for atomic deletion' }
        },
        required: ['recordId']
      }
    },
    {
      name: 'propertyValues',
      title: 'List property values',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Get statistics or distinct values for a specific property, identified by the `id` field returned from findProperties. ' +
        'What this tool returns depends on the property type:\n' +
        '  • number / datetime / date / localdatetime / localtime / duration → returns { min, max } (dates and times as ISO 8601 text in their own type) — use this to answer range, min/max, or spread questions. No findRecords aggregation needed.\n' +
        '  • string / boolean  → returns a list of all distinct values — use this to canonicalize filter values before querying.\n' +
        'Workflow for range/min/max questions: (1) findLabels, (2) findProperties to find the field and get its id and type, (3) call this tool with that id if type is number or a date/time type. ' +
        'With `query`, a text no value matches comes back with warnings naming the stored spelling (RushDB 3.0.14+).',
      inputSchema: {
        type: 'object',
        properties: {
          propertyId: {
            type: 'string',
            description: 'The `id` field from the property object returned by findProperties.'
          },
          query: {
            type: 'string',
            description:
              'Optional text filter: keep the values whose text matches (strings as stored; numbers and dates as shown; a date such as 1993/11/12 or 2013-06 also matches that date in another layout). Matching values come ranked by record count, with counts.'
          },
          match: {
            type: 'string',
            enum: ['contains', 'prefix', 'exact', 'similar'],
            description: 'How `query` matches (default contains). `similar` finds near spellings (spiderman → Spider-Man).'
          },
          domainOnMiss: {
            type: 'number',
            description:
              'When nothing matches and the property holds at most this many distinct values, return all of them instead (searchMissed: true): the data may store the idea as a code ("positive" → "+").'
          },
          orderBy: {
            type: 'string',
            enum: ['asc', 'desc'],
            description: 'Sort order for string value lists.'
          },
          limit: { type: 'number', description: 'Max number of string values to return.' },
          skip: { type: 'number', description: 'Number of string values to skip.' }
        },
        required: ['propertyId']
      }
    },
    {
      name: 'searchValues',
      title: 'Search values',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Find where a value from the question is stored: searches the exact value dictionaries of every property at once and returns { matches: [{ label, property, value, count }], total }. ' +
        'Use it before filtering on a name, code, or phrase the user typed, instead of guessing the field or spelling. ' +
        'match: contains (default), prefix, exact, or similar (near spellings, for typos and punctuation: "spiderman" finds "Spider-Man"). ' +
        'No match means no stored value contains the text: check the spelling, try a shorter word, or read a field\'s values with propertyValues.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The text to look for.' },
          match: { type: 'string', enum: ['contains', 'prefix', 'exact', 'similar'] },
          labels: { type: 'array', items: { type: 'string' }, description: 'Labels to search (all when omitted).' },
          limit: { type: 'number', description: 'Most matches (default 50, max 1000).' },
          minSimilarity: { type: 'number', description: 'similar only: least similarity, 0–1 (default 0.6).' }
        },
        required: ['text']
      }
    },
    {
      name: 'getSchemaSummary',
      title: 'Get schema summary',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Every label with its properties in one live read (never cached): per property its type, record count, exact distinct count, min/max for numbers and dates, and the full value list when it holds few (fewValues, default 10); per label its relationships. ' +
        'Use it to learn how values are coded (e.g. KCT holds "-" and "+") without one call per field.',
      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Labels to summarize (all when omitted).' },
          fewValues: { type: 'number', description: 'List values of properties with at most this many (default 10, max 100).' }
        }
      }
    },
    {
      name: 'resolveNames',
      title: 'Resolve names',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Find the real label or property behind a name you are unsure of (case, separators and plural endings ignored, then ranked by spelling): "patients" → Patient, "patients.birthdate" → Patient.Birthday. ' +
        'Call it instead of guessing when a label or field name is not in the schema. Returns [{ label, property?, score }].',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'A label, a property, or Label.property.' },
          limit: { type: 'number', description: 'Most suggestions (default 5).' }
        },
        required: ['text']
      }
    },
    {
      name: 'getJoinCandidates',
      title: 'Get join candidates',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Which properties reference records of another label (or the same one), found from property names and exact value containment, with evidence (matched values and records, coverage). RushDB Cloud only. ' +
        'Use it to learn how labels connect when the data has no relationships yet, e.g. before joining in a query. Returns [{ source, target, reasons, relationshipType, confidence, evidence, rationale }].',
      inputSchema: {
        type: 'object',
        properties: {
          labels: { type: 'array', items: { type: 'string' }, description: 'Only candidates touching these labels.' },
          minConfidence: { type: 'number', description: 'Lowest confidence returned (default 0.5).' }
        }
      }
    },
    {
      name: 'findProperties',
      title: 'Find properties',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Discover the field names, types, and IDs available on a record label. ' +
        'Always call this before using field names in any query — never guess or invent field names. ' +
        'Filter by label using labels: ["LABEL_NAME"]. `where` is applied to Records, not property metadata. ' +
        'Each returned property object has: id (string), name (string), type (string | number | boolean | datetime | date | localdatetime | localtime | duration | point), recordsCount (number of records that carry this property). ' +
        'Use the `name` field as the field name in where/orderBy/groupBy clauses. ' +
        'Use the `id` field as the `propertyId` argument to propertyValues. ' +
        'After calling this tool, decide the next step based on the field type: ' +
        'number or a date/time type → call propertyValues(propertyId) to get { min, max } for range questions, OR use findRecords with select: { min: ..., max: ... }; ' +
        'point → filter with $within and sort with $distance (getSearchQuerySpec); ' +
        'string or boolean → call propertyValues(propertyId) to get distinct values before filtering.',
      inputSchema: {
        type: 'object',
        properties: {
          where: {
            type: 'object',
            description: 'Record-scoped filter conditions applied before properties are returned.'
          },
          limit: { type: 'number', description: 'Maximum number of properties to return', default: 10 },
          skip: { type: 'number', description: 'Number of properties to skip', default: 0 },
          orderBy: {
            type: 'object',
            description: 'Sorting configuration: key = field, value = asc|desc',
            additionalProperties: { type: 'string', enum: ['asc', 'desc'] }
          }
        },
        required: []
      }
    },
    {
      name: 'findPropertyById',
      title: 'Get property',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Fetch the metadata (name, type, label, recordsCount) of a single property by its ID. ' +
        'Use when you already have a propertyId and need to re-confirm its type or cardinality before calling propertyValues.',

      inputSchema: {
        type: 'object',
        properties: { propertyId: { type: 'string', description: 'ID of the property to retrieve' } },
        required: ['propertyId']
      }
    },
    {
      name: 'deleteProperty',
      title: 'Delete property',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Permanently delete a property and all its values from every record that has it. Irreversible. ' +
        'Confirm with the user before calling.',

      inputSchema: {
        type: 'object',
        properties: { propertyId: { type: 'string', description: 'ID of the property to delete' } },
        required: ['propertyId']
      }
    },
    {
      name: 'findEmbeddingIndexes',
      title: 'List embedding indexes',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List all embedding index policies configured for the current project. ' +
        'Each index entry contains: id, label, propertyName, modelKey, dimensions, enabled, status (pending|indexing|ready|error), createdAt, updatedAt. ' +
        'Call this before creating a new index to check if one already exists for the same label+propertyName.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'createEmbeddingIndex',
      title: 'Create embedding index',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Create a new embedding index policy for a string property. ' +
        'For managed indexes (default), RushDB asynchronously embeds every existing value and keeps new values embedded on write. ' +
        'For external indexes (sourceType: "external"), the client supplies vectors via upsertEmbeddingVectors. ' +
        'Once the index status becomes "ready" (check with getEmbeddingIndexStats), use vectorSearch to query. ' +
        'On RushDB Cloud, managed embedding (the backfill of existing values and later writes) uses AI credits: 10,000 embedded tokens = 1 credit. External indexes and self-hosted engines use none.',
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description:
              'Index name, unique within the project (1–64 of letters, digits, ".", "_", ":", "-"). Defaults to <label>.<property>.<model>.<dimensions>.<similarity>.'
          },
          label: { type: 'string', description: 'Record label to scope the index to (e.g. "Book", "Task").' },
          propertyName: {
            type: 'string',
            description: 'Name of the string property whose values will be embedded.'
          },
          sourceType: {
            type: 'string',
            enum: ['managed', 'external'],
            description:
              'Whether RushDB generates embeddings ("managed") or the client provides them ("external"). Defaults to "managed".'
          },
          similarityFunction: {
            type: 'string',
            enum: ['cosine', 'euclidean'],
            description: 'Similarity function for the vector index. Defaults to "cosine".'
          },
          dimensions: {
            type: 'number',
            description:
              'Vector dimensionality. Required for external indexes. For managed indexes, defaults to the server-configured embedding model dimensions.'
          }
        },
        required: ['label', 'propertyName']
      }
    },
    {
      name: 'upsertEmbeddingVectors',
      title: 'Upsert embedding vectors',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Write pre-computed embedding vectors to an external vector index for a set of records. ' +
        'Only valid for indexes with sourceType "external". ' +
        'Each vector must contain exactly as many dimensions as the index was created with. ' +
        'After upserting, call getEmbeddingIndexStats to check if all records are indexed (status becomes "ready").',
      inputSchema: {
        type: 'object',
        properties: {
          indexId: {
            type: 'string',
            description: 'ID of the external embedding index (from findEmbeddingIndexes).'
          },
          items: {
            type: 'array',
            description: 'Array of record-vector pairs to write.',
            items: {
              type: 'object',
              properties: {
                recordId: { type: 'string', description: 'The __id of the target record.' },
                vector: {
                  type: 'array',
                  items: { type: 'number' },
                  description: 'Pre-computed embedding vector. Length must match index dimensions.'
                }
              },
              required: ['recordId', 'vector']
            }
          }
        },
        required: ['indexId', 'items']
      }
    },
    {
      name: 'deleteEmbeddingIndex',
      title: 'Delete embedding index',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Delete an embedding index policy by its ID and strip all stored embedding vectors for that index. Irreversible. ' +
        'Confirm with the user before calling. Use findEmbeddingIndexes to get the indexId.',
      inputSchema: {
        type: 'object',
        properties: {
          indexId: { type: 'string', description: 'ID or name of the embedding index to delete.' }
        },
        required: ['indexId']
      }
    },
    {
      name: 'getEmbeddingIndexStats',
      title: 'Get embedding index stats',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Return indexing statistics for an embedding index: totalRecords and indexedRecords. ' +
        'Use this to monitor backfill progress after creating an index — when indexedRecords === totalRecords the index is fully ready.',
      inputSchema: {
        type: 'object',
        properties: {
          indexId: {
            type: 'string',
            description: 'ID or name of the embedding index (from findEmbeddingIndexes).'
          }
        },
        required: ['indexId']
      }
    },
    {
      name: 'vectorSearch',
      title: 'Vector search',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Perform direct vector similarity search over records whose `propertyName` has been indexed with createEmbeddingIndex. ' +
        'For managed indexes: provide a free-text `query` — RushDB embeds it and returns the most similar records ranked by similarity (__score). ' +
        'For external indexes: provide a `queryVector` (pre-computed number[]) instead of query text. ' +
        'A `where` filter narrows candidates before ranking. ' +
        'Requires an embedding index in "ready" status for the given label+propertyName. ' +
        'On RushDB Cloud, embedding a text query uses AI credits (10,000 tokens = 1 credit); a queryVector uses none.',
      inputSchema: {
        type: 'object',
        properties: {
          index: {
            type: 'string',
            description:
              "Name of the embedding index to search (as listed by findEmbeddingIndexes or getSchema). When given, propertyName and labels default to the index's own."
          },
          propertyName: {
            type: 'string',
            description: 'Name of the indexed property to search against. Required unless index is given.'
          },
          query: {
            type: 'string',
            description:
              'Free-text query to embed and compare against stored vectors (managed indexes only). Mutually exclusive with queryVector.'
          },
          queryVector: {
            type: 'array',
            items: { type: 'number' },
            description:
              'Pre-computed embedding vector to search with (external indexes). Mutually exclusive with query. Length must match index dimensions.'
          },
          labels: {
            type: 'array',
            items: { type: 'string' },
            description:
              'One or more record labels to scope the search. The first label is used to resolve the embedding index.'
          },
          sourceType: {
            type: 'string',
            enum: ['managed', 'external'],
            description:
              'Select which index type to search. Required when both managed and external indexes exist for the same label+property.'
          },
          similarityFunction: {
            type: 'string',
            enum: ['cosine', 'euclidean'],
            description: 'Disambiguates when multiple indexes share the same label+property+sourceType.'
          },
          dimensions: {
            type: 'number',
            description:
              'Disambiguates when multiple indexes share the same label+property. Inferred from queryVector length when queryVector is supplied.'
          },
          where: {
            type: 'object',
            description: 'Optional filter applied before scoring (activates prefilter mode).'
          },
          mode: {
            type: 'string',
            enum: ['auto', 'exact', 'ann'],
            description:
              'How to rank candidates. "auto" (default): exact on small indexes, the ANN graph on large ones. "exact"/"ann" force a path ("ann" needs a cosine index).'
          },
          ef: {
            type: 'number',
            description: 'ANN gather breadth when the search runs on the ANN graph.'
          },
          scoreThreshold: {
            type: 'number',
            description:
              'Keep only results scoring at least this much (scores depend on the embedding model).'
          },
          weight: {
            type: 'number',
            description:
              "Hybrid only (with `text`): the vector leg's share of the fused score, ≥ 0 (default 1)."
          },
          prefetchLimit: {
            type: 'number',
            description:
              'Hybrid only: hits the vector leg ranks before fusion, 1–10,000 (default 4 × (skip + limit)).'
          },
          fusion: {
            type: 'string',
            enum: ['rrf', 'dbsf'],
            description:
              'Hybrid only: "rrf" (default) fuses ranks; "dbsf" fuses each leg\'s scores normalized by its own distribution.'
          },
          rrfK: { type: 'number', description: 'Hybrid only: the RRF smoothing constant (default 60).' },
          text: {
            type: 'object',
            description:
              'Adds a keyword (BM25) leg, making it a hybrid search: both rankings run over the same filtered records and are fused. ' +
              '`query` defaults to the semantic query; `index` defaults to the one ready text index of the first label (see listTextIndexes).',
            properties: {
              query: { type: 'string' },
              index: { type: 'string' },
              property: { type: 'string' },
              allTerms: { type: 'boolean' },
              phrase: { type: 'boolean' },
              weight: {
                type: 'number',
                description: "The text leg's share of the fused score, ≥ 0 (default 1)."
              },
              prefetchLimit: {
                type: 'number',
                description: 'Hits the text leg ranks before fusion, 1–10,000.'
              }
            }
          },
          limit: { type: 'number', description: 'Maximum number of results to return (default 10).' },
          skip: { type: 'number', description: 'Number of results to skip for pagination (default 0).' }
        },
        required: []
      }
    },
    {
      name: 'listTextIndexes',
      title: 'List text indexes',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List the project\'s keyword (BM25) text indexes: name, label, property ("*" = every string of the record), consistency and status.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'createTextIndex',
      title: 'Create text index',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Declare a keyword (BM25) text index over one property of a label, or every string of it (property "*"). ' +
        'It is built online; once its status is "ready" (listTextIndexes), search it with textSearch or as the `text` leg of vectorSearch.',
      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Record label to index.' },
          property: {
            type: 'string',
            description: 'Property to index, or "*" for every string of the record.'
          },
          name: {
            type: 'string',
            description:
              'Index name, unique within the project. Defaults to <label>.<property>.text ("all" for "*").'
          },
          consistency: {
            type: 'string',
            enum: ['eventual', 'immediate'],
            description:
              '"eventual" (default): searches see changes shortly after they commit. "immediate": every search sees every committed change.'
          }
        },
        required: ['label', 'property']
      }
    },
    {
      name: 'deleteTextIndex',
      title: 'Delete text index',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description: 'Drop a text index by name. Irreversible. Confirm with the user before calling.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Name of the text index (from listTextIndexes).' }
        },
        required: ['name']
      }
    },
    {
      name: 'listIndexes',
      title: 'List property indexes',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List the project\'s ordered and unique property indexes (RushDB 3.0.14+): name, label, property (stored normalized, unitPrice → unitprice), unique and status. ' +
        'A unique index means the label holds each value of that property at most once. Text indexes are in listTextIndexes, embedding indexes in findEmbeddingIndexes.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'createIndex',
      title: 'Create property index',
      annotations: WRITE,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Declare an ordered index on one property of a label (RushDB 3.0.14+): faster filters, ranges, sorting, and $within on a point property. ' +
        'unique: true also refuses any write that would give a second record of the label a value another record of it holds (one record per email, SKU, external id). ' +
        'Declaring a unique index over data that already repeats a value is refused: find and fix the duplicates first. ' +
        'It is built online and starts in status "building" (listIndexes).',
      inputSchema: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'Record label to index (exact spelling from the schema).' },
          property: { type: 'string', description: 'Property to index.' },
          unique: {
            type: 'boolean',
            description: 'true: one record of the label per value; conflicting writes fail with 409. Default false (ordered only).',
            default: false
          },
          name: {
            type: 'string',
            description: 'Index name, unique within the project. Defaults to <label>.<property>.ordered (or .unique).'
          }
        },
        required: ['label', 'property']
      }
    },
    {
      name: 'deleteIndex',
      title: 'Delete property index',
      annotations: IDEMPOTENT_DESTROY,
      securitySchemes: WRITE_SCHEMES,
      description:
        'Drop an ordered or unique index by name. Records are kept; dropping a unique index lets the label repeat values again. Confirm with the user before calling.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Name of the index (from listIndexes).' }
        },
        required: ['name']
      }
    },
    {
      name: 'textSearch',
      title: 'Text search',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Keyword (BM25) search over a text index: records matching `query`, best first (__score), among those `labels` and `where` select. ' +
        '`total` counts every match. Query syntax: words match any (or all with allTerms), "quoted phrases", -excluded, +required.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Keywords to match.' },
          index: {
            type: 'string',
            description:
              'Text index name (from listTextIndexes). Defaults to the one ready text index of the first label.'
          },
          property: {
            type: 'string',
            description: 'Narrows the choice of text index to one over this property.'
          },
          labels: { type: 'array', items: { type: 'string' }, description: 'Record labels to search.' },
          where: { type: 'object', description: 'Filter applied before ranking.' },
          allTerms: { type: 'boolean', description: 'Every keyword must match (AND) instead of any (OR).' },
          phrase: { type: 'boolean', description: 'Match the keywords as one phrase.' },
          limit: { type: 'number', description: 'Maximum number of results (default 10).' },
          skip: { type: 'number', description: 'Results to skip for pagination (default 0).' }
        },
        required: ['query']
      }
    },
    {
      name: 'semanticSearch',
      title: 'Semantic search',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Deprecated alias for vectorSearch. Performs direct vector similarity search over records whose `propertyName` has been indexed with createEmbeddingIndex. ' +
        'Prefer vectorSearch for new integrations. For natural-language schema-aware querying, use smartSearch.',
      inputSchema: {
        type: 'object',
        properties: {
          propertyName: { type: 'string', description: 'Name of the indexed property to search against.' },
          query: {
            type: 'string',
            description:
              'Free-text query to embed and compare against stored vectors (managed indexes only). Mutually exclusive with queryVector.'
          },
          queryVector: {
            type: 'array',
            items: { type: 'number' },
            description:
              'Pre-computed embedding vector to search with (external indexes). Mutually exclusive with query. Length must match index dimensions.'
          },
          labels: {
            type: 'array',
            items: { type: 'string' },
            description:
              'One or more record labels to scope the search. The first label is used to resolve the embedding index.'
          },
          sourceType: {
            type: 'string',
            enum: ['managed', 'external'],
            description:
              'Select which index type to search. Required when both managed and external indexes exist for the same label+property.'
          },
          similarityFunction: {
            type: 'string',
            enum: ['cosine', 'euclidean'],
            description: 'Disambiguates when multiple indexes share the same label+property+sourceType.'
          },
          dimensions: {
            type: 'number',
            description:
              'Disambiguates when multiple indexes share the same label+property. Inferred from queryVector length when queryVector is supplied.'
          },
          where: {
            type: 'object',
            description: 'Optional filter applied before scoring (activates prefilter mode).'
          },
          mode: {
            type: 'string',
            enum: ['auto', 'exact', 'ann'],
            description:
              'How to rank candidates. "auto" (default): exact on small indexes, the ANN graph on large ones. "exact"/"ann" force a path ("ann" needs a cosine index).'
          },
          ef: {
            type: 'number',
            description: 'ANN gather breadth when the search runs on the ANN graph.'
          },
          scoreThreshold: {
            type: 'number',
            description:
              'Keep only results scoring at least this much (scores depend on the embedding model).'
          },
          limit: { type: 'number', description: 'Maximum number of results to return (default 10).' },
          skip: { type: 'number', description: 'Number of results to skip for pagination (default 0).' }
        },
        required: ['propertyName', 'labels']
      }
    },
    {
      name: 'listConnections',
      title: 'List connections',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List the project\'s connections to SaaS tools (CRM, billing, support, issue tracking, docs, spreadsheets), custom APIs and webhooks. ' +
        'Each has its status (ready, paused, needs_reauth), mode and schedule, lastSuccessAt, lastError, the running sync (activeRunId) and per-stream label, record count and lastSyncedAt. ' +
        'Use it to tell where a label\'s records come from and how fresh they are before answering questions about recent data.',
      inputSchema: { type: 'object', properties: {}, required: [] }
    },
    {
      name: 'getConnection',
      title: 'Get connection',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'One connection by id (from listConnections): status, schedule (nextRunAt), last run and success, last error, and per-stream record counts and lastSyncedAt. ' +
        'Credentials are never returned.',
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'string', description: 'Connection id from listConnections.' } },
        required: ['id']
      }
    },
    {
      name: 'syncConnection',
      title: 'Sync connection',
      // Pulls data from the connected external source.
      annotations: { ...DESTROY, openWorldHint: true },
      securitySchemes: WRITE_SCHEMES,
      description:
        'Start a sync of a connection now, to refresh its data: every enabled stream, or the streams named. ' +
        'Returns the queued import run; follow it with getImport until its status is completed, partial, failed or cancelled. ' +
        'Only when the user asks for fresh data or the connection\'s lastSuccessAt is too old for the question; a sync writes to the project. ' +
        'full: true re-reads everything from the start (slow; only when asked or when incremental data looks wrong). If a sync is already queued or running, that run is returned instead of a new one. Push (webhook) connections cannot be synced.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Connection id from listConnections.' },
          streams: {
            type: 'array',
            items: { type: 'string' },
            description: 'Stream names to sync (e.g. ["contacts"]); omit for every enabled stream.'
          },
          full: { type: 'boolean', description: 'Ignore stored cursors and read everything again.' }
        },
        required: ['id']
      }
    },
    {
      name: 'listImports',
      title: 'List import runs',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'List import runs, newest first: background file imports (kind "file") and connection syncs (kind "sync"), with status, records written and deleted, links created, errors and timing. ' +
        'Filter by kind or connectionId to see the sync history of one connection.',
      inputSchema: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['file', 'sync'], description: 'Only file imports or only connection syncs.' },
          connectionId: { type: 'string', description: 'Only the syncs of this connection.' },
          limit: { type: 'number', description: 'Runs to return, 1–100 (default 20).' },
          skip: { type: 'number', description: 'Runs to skip for pagination.' }
        },
        required: []
      }
    },
    {
      name: 'getImport',
      title: 'Get import run',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'One import run by id (a file import or a connection sync, e.g. the run syncConnection returned): status (queued, running, paused_billing, completed, partial, failed, cancelled), ' +
        'progress per file or stream, error sample, and once finished a summary (labels written, relationship suggestions pending review).',
      inputSchema: {
        type: 'object',
        properties: { id: { type: 'string', description: 'Import run id.' } },
        required: ['id']
      }
    },
    {
      name: 'runSql',
      title: 'Run SQL',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Run one read-only SELECT (PostgreSQL dialect) over the project and return its rows as columns + rows. ' +
        'Labels are tables ("Person"), properties are quoted columns plus __id, relationship type T is rushdb_edges.t ' +
        '(join __source_id / __target_id to __id); getSchemaMarkdown lists the exact names and how to write the query. ' +
        'Aggregate in SQL for counts and totals. hasMore: page on with skip. ' +
        'An error names what to fix (unknown table or column with suggestions, a time or size limit): fix the statement and run it again. ' +
        'Free on every plan.',
      inputSchema: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: 'One SELECT (or WITH … SELECT), no semicolon.' },
          limit: { type: 'number', description: 'Rows to return, default 100, at most 1000.' },
          skip: { type: 'number', description: 'Rows to skip, for the next page (default 0).' }
        },
        required: ['sql']
      }
    },
    {
      name: 'smartSearch',
      title: 'Smart search',
      annotations: READ_ONLY,
      securitySchemes: READ_SCHEMES,
      description:
        'Convert a natural-language question into one read-only SQL statement over the project schema, run it, and return the results plus the statement, a short title for it and any warnings. ' +
        'Rows that select a record come back as records; aggregates such as counts and totals come back as plain rows. ' +
        'Use this for user-facing questions such as "Who are piloting Falcon?" or "How many orders per city?". ' +
        'For direct vector similarity over an embedding index, use vectorSearch instead. ' +
        'On RushDB Cloud each call uses AI credits (a typical question is about 1 credit); a self-hosted engine uses none.',
      inputSchema: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'Natural-language search request to convert into SQL and run.'
          },
          limit: { type: 'number', description: 'Maximum number of results to return (at most 1000).' },
          skip: { type: 'number', description: 'Number of results to skip for pagination (default 0).' }
        },
        required: ['prompt']
      }
    }
  ] as const satisfies Array<Omit<Tool, 'outputSchema'>>
).map((tool) => ({
  ...tool,
  outputSchema: outputSchemas[tool.name],
  // Mirrored in _meta for clients that read securitySchemes from there (Apps SDK).
  _meta: { securitySchemes: tool.securitySchemes }
}))
