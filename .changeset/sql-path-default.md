---
'@rushdb/mcp-server': minor
---

SQL is now how the server answers questions. New `runSql` tool: one read-only `SELECT` over the project, returned as `columns` + `rows` with `hasMore` for paging, and a refused statement explained with its code and a hint so the agent can fix it. `getSchemaMarkdown` returns the schema led by how to query it in SQL (`dialect: "searchQuery"` adds property ids). The server instructions are rewritten for SQL-first work, and `runSql` also works in direct mode against an engine that runs SQL (`sql` among `rushdb serve --languages`, as in the default set). Tools that still filter with a SearchQuery `where` (`bulkDeleteRecords`, `exportRecords`, `findOneRecord`, `findUniqRecord`, `findRelationships`, `findLabels`, `findProperties`) state its syntax in their own description. Output schemas are no longer listed; results still carry structured content.

BREAKING (shipped as a minor): `findRecords`, `getSearchQuerySpec` and `getQueryBuilderPrompt` are removed. Answer questions with `getSchemaMarkdown` and `runSql` instead: counts, lists, filters, rankings, groupings and joins are one `SELECT`. The toolset switch is removed as well: `RUSHDB_MCP_TOOLS` and `?tools=` on the hosted endpoint are ignored, and there is one toolset. Needs `@rushdb/javascript-sdk` 3.6.0 (`ai.runSql` options and direct-mode SQL) and a RushDB Core with the SQL path.
