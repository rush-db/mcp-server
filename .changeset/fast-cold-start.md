---
'@rushdb/mcp-server': minor
---

Fixes for a fresh setup against a local engine.

- Start fast from a cold `npx -y @rushdb/mcp-server`: the package now ships as a bundled build with no runtime dependencies, so npx downloads one 200 kB tarball instead of about 100 packages. The hosted HTTP mode code loads only when `MCP_TRANSPORT=http`.
- Upgrade `@modelcontextprotocol/sdk` to 1.32.2 (bundled). A client that offers a newer protocol version than the server knows gets an answer with the latest version the server supports.
- `getSearchQuerySpec` takes an optional `section`. With no argument it returns a short table of contents; with a number or slug (`"where"`, `"select"`, `"groupby"`, …) it returns that section; `section: "all"` returns the full text. This changes the no-argument result: a caller that expects the whole spec from it should pass `section: "all"`.
- `bulkCreateRecords` with `returnResult: false` reports how many rows were written instead of "0 records".
- `getSchemaMarkdown` on a store with no records says the database is connected and empty instead of returning an empty schema.
- `--help` and `--version` flags. In direct mode the server stops at startup with a clear message when the engine settings are missing or no engine answers at `RUSHDB_ENGINE_URL`.
