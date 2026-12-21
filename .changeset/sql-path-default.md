---
'@rushdb/mcp-server': minor
---

SQL is now the default way to answer questions. New `runSql` tool: one read-only `SELECT` over the project, returned as `columns` + `rows` with `hasMore` for paging, and a refused statement explained with its code and a hint so the agent can fix it. `getSchemaMarkdown` takes `dialect` and, in the default toolset, returns the schema led by how to query it in SQL. The server instructions are rewritten for SQL-first work.

Behaviour change: the default toolset (`sql`) no longer lists the SearchQuery read tools (`findRecords`, `findRelationships`, `findLabels`, `findProperties`, `findPropertyById`, `propertyValues`, `getSchema`, `getQueryBuilderPrompt`, `findOneRecord`, `findUniqRecord`) nor output schemas; they stay callable by name. `?tools=classic` on the hosted endpoint or `RUSHDB_MCP_TOOLS=classic` restores every tool and the previous instructions. Direct mode (standalone engine) keeps the classic toolset. Needs `@rushdb/javascript-sdk` with `ai.runSql` options and a RushDB Core with the SQL path; against an older Core, `runSql` still works and the schema has no SQL guide.
