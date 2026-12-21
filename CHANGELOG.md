# @rushdb/mcp-server

## 3.9.0

### Minor Changes

- b5482bc: SQL is now how the server answers questions. New `runSql` tool: one read-only `SELECT` over the project, returned as `columns` + `rows` with `hasMore` for paging, and a refused statement explained with its code and a hint so the agent can fix it. `getSchemaMarkdown` returns the schema led by how to query it in SQL (`dialect: "searchQuery"` adds property ids). The server instructions are rewritten for SQL-first work, and `runSql` also works in direct mode against an engine that runs SQL (`sql` among `rushdb serve --languages`, as in the default set). Tools that still filter with a SearchQuery `where` (`bulkDeleteRecords`, `exportRecords`, `findOneRecord`, `findUniqRecord`, `findRelationships`, `findLabels`, `findProperties`) state its syntax in their own description. Output schemas are no longer listed; results still carry structured content.

  BREAKING (shipped as a minor): `findRecords`, `getSearchQuerySpec` and `getQueryBuilderPrompt` are removed. Answer questions with `getSchemaMarkdown` and `runSql` instead: counts, lists, filters, rankings, groupings and joins are one `SELECT`. The toolset switch is removed as well: `RUSHDB_MCP_TOOLS` and `?tools=` on the hosted endpoint are ignored, and there is one toolset. Needs `@rushdb/javascript-sdk` 3.6.0 (`ai.runSql` options and direct-mode SQL) and a RushDB Core with the SQL path.

## 3.8.0

### Minor Changes

- f13f61d: Honest write annotations for the ChatGPT directory, AI credits errors, and the server's own OAuth protected resource metadata.

  - **Breaking for stdio callers that upserted through the create tools:** `createRecord` and `bulkCreateRecords` are create-only and no longer accept `options.merge`, `options.mergeBy` or `options.mergeStrategy`; `bulkCreateRecords` forwards only `returnResult` and `skipEmptyValues`. A call that still passes a merge option is refused with a message naming the replacement, and nothing is written. Use the new `upsertRecords` tool instead: `label`, `data` (one or more rows), `mergeBy` and `mergeStrategy` (`append` by default, or `rewrite`) as top-level arguments, with the same batching, `transactionId`, `returnResult` and `skipEmptyValues` as `bulkCreateRecords`. `upsertRecords` is marked destructive and not idempotent, so clients that confirm overwrites ask first.
  - `createRecord`'s description says `data` must be flat and points nested JSON to `bulkCreateRecords`.
  - `approveRelationshipPattern` is marked destructive and idempotent, and its description says what it writes: one relationship per matching record pair (`join_pattern`, which also replaces default-type links between those pairs) or a retype of the existing default relationships (`retype_existing_relationship`), applied in the background and again to records written later. The result text says linking runs in the background.
  - RushDB Cloud AI credits refusals become clear tool errors: 402 when the plan's AI credits are used up or the spend cap is reached (with the credits needed and left, and the upgrade or spend cap step), 429 when the project reached its daily AI limit (with the reset time), and 413 when an AI request's input is too large. Other 402 billing refusals relay the server's reason.
  - `smartSearch`, `createEmbeddingIndex`, `vectorSearch` (text queries) and `analyzeRelationshipPatterns` say they use AI credits on RushDB Cloud; `analyzeRelationshipPatterns` reports the estimated credits.
  - Hosted HTTP mode serves its own `/.well-known/oauth-protected-resource` (and the `/mcp`-suffixed variants) instead of forwarding them to the platform: `resource` is the `/mcp` endpoint URL, `authorization_servers` is the server's origin (the issuer of the authorization server metadata it serves), `scopes_supported` lists only the scopes the authorization server offers, and `resource_documentation` is https://docs.rushdb.com/connect/mcp. The `WWW-Authenticate` challenge points at `/.well-known/oauth-protected-resource/mcp`, and tokens issued for the `/mcp` resource are accepted alongside existing ones.

## 3.7.0

### Minor Changes

- fb1b605: Fixes for a fresh setup against a local engine.

  - Start fast from a cold `npx -y @rushdb/mcp-server`: the package now ships as a bundled build with no runtime dependencies, so npx downloads one 200 kB tarball instead of about 100 packages. The hosted HTTP mode code loads only when `MCP_TRANSPORT=http`.
  - Upgrade `@modelcontextprotocol/sdk` to 1.32.2 (bundled). A client that offers a newer protocol version than the server knows gets an answer with the latest version the server supports.
  - `getSearchQuerySpec` takes an optional `section`. With no argument it returns a short table of contents; with a number or slug (`"where"`, `"select"`, `"groupby"`, …) it returns that section; `section: "all"` returns the full text. This changes the no-argument result: a caller that expects the whole spec from it should pass `section: "all"`.
  - `bulkCreateRecords` with `returnResult: false` reports how many rows were written instead of "0 records".
  - `getSchemaMarkdown` on a store with no records says the database is connected and empty instead of returning an empty schema.
  - `--help` and `--version` flags. In direct mode the server stops at startup with a clear message when the engine settings are missing or no engine answers at `RUSHDB_ENGINE_URL`.

## 3.6.0

### Minor Changes

- 7650a21: Support RushDB 3.0.14.

  - Catalog check: `findRecords` and `propertyValues` return the server's `warnings` (a label, property or compared text no record holds, with the stored spelling, the property that stores the text, or similar names), listed first in the tool text so the agent re-runs with the stored value instead of answering "nothing found". `findRecords` and `bulkDeleteRecords` take `check: "warn" | "strict" | "off"`, sent only when set. A strict refusal comes back as a tool error listing the warnings.
  - Unique indexes: new `listIndexes`, `createIndex` (`unique: true`) and `deleteIndex` tools for ordered and unique property indexes. A unique conflict (409) names the label, property and the record holding the value. Other HTTP errors keep the server's reason beside the hint.
  - `bulkCreateRecords` sends batches of 5,000 flat rows (10,000 nested documents, at most about 8 MB each). **Behavior change:** a call larger than one batch is no longer all-or-nothing unless it passes a `transactionId`. If a batch fails, the error names the batches that committed (or are staged in the transaction), the batch that failed and those not sent, with their row ranges, so only the rest is resent. Calls that fit in one batch send one request, as before.
  - The search query spec and system prompt cover the new types (date, localdatetime, localtime, duration, point), datetimes kept to the microsecond with their offset, `$within` and `$distance`, and typed `$min`/`$max`/`$timeBucket`. `updateRelation` `types` accepts the new types.
  - Fixed: the system prompt said the schema markdown has per-property record counts (only `getSchema` JSON has them), and the README tool counts (now 56).

  Everything new is optional: with a RushDB server before 3.0.14 no `check` is sent and no warnings come back. The index tools need a RushDB SDK with `db.indexes`.

## 3.5.0

### Minor Changes

- d0a7827: Prepare the hosted MCP server for directory listings: accurate auth schemes, complete tool annotations and domain verification.

  - **Tool annotations.** Every tool now has a `title`, and its annotations set `readOnlyHint`, `destructiveHint` and `openWorldHint` explicitly, plus `idempotentHint` where repeating a call has no further effect. Tools that overwrite existing data are now marked destructive: `updateRecord`, `updateRelation`, `upsertEmbeddingVectors` and `syncConnection` (`setRecord` already was). `syncConnection` is also open-world, since it pulls from the connected external source. Clients may ask for confirmation before these calls more often. The `createRecord` and `bulkCreateRecords` descriptions now say that upsert options change matching records in place.
  - **Security schemes.** Read tools no longer advertise the `noauth` security scheme. Every call to `POST /mcp` needs a bearer token, so they now declare only `oauth2` with `records:read`. Every tool also mirrors its `securitySchemes` in `_meta.securitySchemes`. A session without `records:read` or `records:write` no longer sees the read tools. An OAuth session granted `records:write` also gets the read tools: write implies read, as it already did for API keys.
  - **OpenAI domain verification.** HTTP mode serves the verification token at `/.well-known/openai-apps-challenge`. The `/.well-known/*` proxy to platform core was registered first and answered this path with the dashboard's HTML. The token now comes from the `OPENAI_APPS_CHALLENGE_TOKEN` environment variable and is served as plain text; without it the path returns 404.
  - `chatgpt-app-submission.json` is removed from the repository (it was never part of the npm package). Directory submission material now lives in `rush-db/agent-plugins`.

## 3.4.1

### Patch Changes

- 05aeb96: Report tool errors as they are. In HTTP (OAuth) mode every failed call used to say "you haven't configured your RushDB credentials", because the server checked `RUSHDB_API_KEY` in its own environment; it now uses the request's credentials and maps the upstream status (400, 401, 403, 404, 5xx) as stdio mode does. Every error result now sets `isError: true`.

  A key that `/tokens/current` rejects (401/403) now stops stdio start-up with a message, and gets a 401 in HTTP mode, instead of starting with every tool listed. Network errors still fall back to full scopes.

## 3.4.0

### Minor Changes

- 2fe7975: Tools for synced company data and background imports (RushDB Cloud only, not offered in direct mode): `listConnections` and `getConnection` show where a label's records come from and how fresh they are (status, schedule, last success and error, per-stream record count and last sync), `listImports` and `getImport` follow import runs (file imports and connection syncs), and the write tool `syncConnection` refreshes a connection now (every enabled stream or the ones named, `full` to re-read everything). The system prompt tells the agent to check freshness before answering about recent data and to offer a sync rather than start one unasked. Needs `@rushdb/javascript-sdk` with `db.connections` and `db.imports`.

## 3.3.1

### Patch Changes

- 8153820: Fix OAuth sign-in through the hosted server: the OAuth proxy no longer forwards the upstream `content-encoding` header on a body it has already decompressed, so clients can read the token response.

## 3.3.0

### Minor Changes

- 48bda87: Add the `updateRelation` tool to change the properties of existing relationships

  - **What it does:** updates the relationships of one `relationType` from `sourceId` to each target.
    - `set` writes values; `unset` removes properties.
    - `types` marks values JSON can't type: `{ "since": "datetime" }` stores an ISO string as a datetime.
    - `direction: "incoming"` reverses the pair.
    - Pairs without such a relationship are skipped, and the result reports how many relationships were `updated`.
  - **Availability:** works on RushDB Cloud and on a self-hosted engine (direct mode).
  - **Requirements:** RushDB 3.0.4 or newer, and `@rushdb/javascript-sdk` with `relationships.update`.

## 3.2.0

### Minor Changes

- 9fef168: `smartSearch` runs on SQL: RushDB Cloud turns the prompt into one read-only SQL statement and runs it. The tool returns `sql` and a short `name` for the statement instead of `searchQuery`, and takes `skip`/`limit` instead of `currentQuery`. Breaking for clients that read `searchQuery`; requires `@rushdb/javascript-sdk` 3.2.0.

## 3.1.1

### Patch Changes

- d39feb1: Docs and package metadata only: the README, description and keywords use RushDB's current wording, and the README has a compatibility table. No code changes.

## 3.1.0

### Minor Changes

- 1f00ddd: New read-only tools that keep an agent from guessing values and names: `searchValues` (where a value from the question is stored, across every property; `match: similar` for near spellings), `getSchemaSummary` (every label's properties with distinct counts, ranges and small fields' values in one live read), `resolveNames` (the real label or property behind a name not in the schema) and `getJoinCandidates` (how labels reference each other, with evidence; RushDB Cloud only, not offered in direct mode). `propertyValues` applies its `query` as a value search with counts, `match` and `domainOnMiss`. The others work in Cloud and direct mode; they need `@rushdb/javascript-sdk` with the catalog lookups.

## 3.0.1

### Patch Changes

- 157242b: Refresh the published README with the current 3.x MCP tool catalog.

## 3.0.0

### Major Changes

- 7662baa: 3.0: runs on `@rushdb/javascript-sdk` 3 (RushDB Cloud on the Rust engine, or a standalone engine in
  direct mode). Breaking: `detachRelation` no longer accepts `transactionId` (detach cannot be staged
  in a transaction), and without `relationType` it removes relationships of every type.

### Minor Changes

- 7662baa: Add standalone-engine direct mode for local stdio MCP clients and advertise only engine-backed tools in that mode.
- 7662baa: Direct mode (`RUSHDB_MODE=direct`, a standalone engine) offers every tool whose SDK methods run on the
  engine — now including relationships, bulk import, CSV export, text indexes and keyword search, external
  vector indexes, and `findRecords` with ordering, projections and aggregations. Which tools are offered is
  derived from the SDK's list of RushDB Cloud methods (`TOOL_SDK_METHODS`), so the two cannot drift; the
  Cloud tools (`smartSearch`, the relationship-pattern tools) are not listed and are refused if called.
  `vectorSearch`, `semanticSearch` and `createEmbeddingIndex` describe their direct-mode form. New
  `RUSHDB_ENGINE_SCOPE` for a multitenant engine.

  `detachRelation` without `relationType` removes relationships of every type, and no longer takes a
  `transactionId` (the engine cannot stage a detach). In direct mode, creating, updating, deleting by id,
  attaching and importing records inside a transaction are staged into it.

- 7662baa: Hybrid search fusion controls. `fusion: 'dbsf'` fuses each leg's scores normalized by its own
  distribution (mean ± 3σ, as Qdrant defines DBSF) instead of ranks (`rrf`, the default, with
  `rrfK`). Each leg takes a `weight` (its share of the fused score) and a `prefetchLimit` (hits it
  ranks before fusion, 1–10,000). On `vectorSearch`, the top-level `weight`/`prefetchLimit` are the
  vector leg's and `text.weight`/`text.prefetchLimit` the text leg's; the result reports `fusion`.
- 7662baa: Embedding indexes have names. A name is unique within a project, defaults to
  `<label>.<property>.<model>.<dimensions>.<similarity>`, and is returned when indexes are listed.
  Search (`index`), inline vectors (`index`), stats, vector upsert and delete accept an index's name
  as well as its id. The dashboard asks for the name in a second step when creating an index,
  prefilled with the default.
- 7662baa: Keyword (BM25) search. Text indexes cover one property of a label, or every string of it (`*`),
  and are declared, listed and dropped through `/text-indexes` (`db.textIndexes`, MCP
  `createTextIndex` / `listTextIndexes` / `deleteTextIndex`), with a default name of
  `<label>.<property>.text`. `POST /search/text` (`db.records.textSearch`, MCP `textSearch`) ranks
  matching records among those `labels` and `where` select, and `total` counts every match. A
  vector search with a `text` leg becomes a hybrid search the engine fuses. The dashboard lists and
  creates text indexes on the Search Indexes page and adds a Keyword search mode to Records.

### Patch Changes

- 7662baa: The RushDB engine is the only data store; what remained of the Neo4j-backed platform is removed.

  - Projects no longer carry a `customDb` (bring-your-own Neo4j) connection: the `projects.custom_db`
    column is dropped (migration `0010_drop_project_custom_db`), `GET /sdk/settings` no longer
    returns `customDb`, `DELETE /projects/:id` no longer takes `shouldStoreCustomDbData`, and the
    dashboard drops the "External Instance" badge. Every project is metered the same way.
  - `POST /query/raw` returns `{ records }` (the always-empty `summary` is gone). Raw queries are
    openCypher run by the engine, which must have the `cypher` language enabled.
  - A write sent with `x-transaction-id` defers its side effects (recount, schema refresh,
    relationship automation) to `POST /tx/:txId/commit`, and a failed request inside a transaction
    rolls the transaction back. Both checks keyed off a Neo4j transaction object that was no longer
    attached, so neither ran.
  - `RUSHDB_TRANSACTION_TIMEOUT_MS` no longer falls back to `NEO4J_TRANSACTION_TIMEOUT_MS`.
  - The CLI `db-restore` command now recounts the project after the restore; it never ran before.
  - Deploy templates (Compose, Helm, Fly) run the engine with `--multitenant --languages cypher`,
    which Core requires: it scopes every request to its project. Heroku's `app.json` sets
    `RUST_ENGINE_URL` / `RUST_ENGINE_TOKEN`, the variables Core reads.
  - SDK: `serverSettings` drops `customDB` / `managedDB`; doc comments no longer mention Neo4j.

## 2.13.0

### Minor Changes

- 5544dbc: Add metrics

## 2.11.0

### Minor Changes

- 111943d: Loosen datetime detection on import: `YYYY-MM-DD` (date-only) strings are now automatically typed as `datetime`, not just full ISO 8601 timestamps. This means values like `2026-07-23` work the same as `2026-07-23T12:00:00Z` — they get datetime comparisons, time-based aggregations, and the correct `__proptypes` entry — without any extra configuration.

### Patch Changes

- Updated dependencies [111943d]
- Updated dependencies [111943d]
  - @rushdb/javascript-sdk@2.11.0

## 2.10.2

### Patch Changes

- 3104b26: Import and querying stability improvements
- Updated dependencies [3104b26]
  - @rushdb/javascript-sdk@2.10.2

## 2.10.1

### Patch Changes

- 0b1331c: Update stale unit tests
- Updated dependencies [0b1331c]
  - @rushdb/javascript-sdk@2.10.1

## 2.10.0

### Minor Changes

- d393b28: Separate Smart Search from vector search across SDKs, MCP, dashboard, and docs.

  - Add `db.records.vectorSearch({...})` as the JavaScript SDK API for direct vector similarity search.
  - Keep `db.ai.search(prompt)` for schema-aware Smart Search that generates and executes a `SearchQuery`.
  - Add MCP `vectorSearch` and keep `semanticSearch` as a deprecated compatibility alias.
  - Update dashboard semantic retrieval to use the new records vector-search surface.
  - Refresh docs and examples, including a Smart Search guide with flow, caveats, and limitations.

### Patch Changes

- Updated dependencies [d393b28]
  - @rushdb/javascript-sdk@2.10.0

## 2.9.1

### Patch Changes

- 0ac46fd: Rework `$cycle` and stabilize relationship/query intelligence

  - **`$cycle` is now a record-level operator**: `where: { $cycle: { type, direction, hops } }` — the value IS the traversal spec. Replaces the previous `KEY: { $cycle: true, $relation: {...} }` block form entirely (breaking: the old form now throws). Compiles to an `EXISTS` subquery so the engine stops at the first cycle found per record instead of enumerating every path — avoids exponential blowup on densely connected graphs. Default traversal hop cap (`RUSHDB_MAX_TRAVERSAL_HOPS`) lowered from 25 to 10 to keep worst-case queries within the transaction budget.
  - **Relationship pattern suggestions are now verified against live data**: candidates are proposed from schema names/types and LLM semantic judgment, then confirmed with a real graph probe before being surfaced — sampled schema values (which carry no signal on high-cardinality data) no longer gate or reject a suggestion.
  - SmartSearch prompts and specs (core, MCP server, skills, docs) made more data-agnostic and kept in sync across all four DSL mirrors.
  - Fix: CSV import no longer fails when a column parses to a JS `Date` (folded back to ISO string).
  - Fix: dashboard record search box text no longer leaks between project switches.

- Updated dependencies [0ac46fd]
  - @rushdb/javascript-sdk@2.9.1

## 2.9.0

### Minor Changes

- d05e56c: Add variable-length (multihop) traversal and cycle detection to SearchQuery

  **`$relation.hops`** — traverse a relationship pattern up to N hops in a single `where` block, without naming intermediate records:

  ```ts
  db.records.find({
    labels: ["EMPLOYEE"],
    where: {
      EMPLOYEE: {
        $alias: "$manager",
        $relation: {
          type: "REPORTS_TO",
          direction: "out",
          hops: { min: 1, max: 4 },
        },
        name: { $contains: "Alice" },
      },
    },
  });
  ```

  `hops` accepts an exact count (`hops: 3`) or a range (`{ min?, max? }`, `min` defaults to 1). `type` and `direction` apply to every hop; the nested label and its criteria constrain only the endpoint record. Omitting `type` traverses any relationship — RushDB's internal property metadata edges are automatically excluded, so untyped traversal never leaves the user's data model.

  **`$cycle`** — find records sitting on a closed path back to themselves (fraud rings, circular ownership, dependency cycles):

  ```ts
  db.records.find({
    labels: ["ACCOUNT"],
    where: {
      $cycle: {
        type: "TRANSFERRED_TO",
        direction: "out",
        hops: { min: 2, max: 6 },
      },
    },
  });
  ```

  `$cycle` is a record-level predicate: its value is the traversal spec itself (`type`, `direction`, `hops` — `hops` mandatory, `min` ≥ 2, defaulting to 2). A cycle has no separate endpoint, so it accepts no `$alias`, no property criteria, and no nested labels. Combine with `$not` to select records not on a cycle.

  **Traversal depth policy** — `hops.max` is capped per deployment via `RUSHDB_MAX_TRAVERSAL_HOPS` (default 10) on the shared cloud connection. Self-hosted deployments (`RUSHDB_SELF_HOSTED=true`) and projects with a custom external Neo4j allow unbounded traversal (`max` omitted), guarded by the existing transaction timeout.

  Also in this release:

  - New SDK types: `TraversalHops` and `TraversalRelationOptions` (TypeScript); matching `TypedDict`s in the Python SDK.
  - NL→query (smart search), the MCP server spec/tools, and the query-builder/data-modeling skills all understand `hops` and `$cycle`.
  - Docs: full operator reference in Where Operators, updated hierarchy-modeling tutorial, and a new "Detecting Fraud Rings" tutorial.

### Patch Changes

- Updated dependencies [d05e56c]
  - @rushdb/javascript-sdk@2.9.0

## 2.8.1

### Patch Changes

- 8fece4f: Remove redundant api guard
- Updated dependencies [8fece4f]
  - @rushdb/javascript-sdk@2.8.1

## 2.8.0

### Minor Changes

- cb1db5e: Bulk relationships overhaul, Zod validation migration, and a dashboard UI refresh.

  ### Bulk relationships API

  - **Single-pass hash join for `relationships.createMany` / `deleteMany`.** The key-join path used to re-match the target label once per source record, so an unscoped source side went quadratic — ~2,100 source records timed out at the gateway even when only a handful of pairs were written. The join now enumerates each side once and emits distinct pairs, so cost tracks `O(|source| + |target| + pairs)` instead of label size. Covered by a new scale regression e2e suite (`relationships.createMany.unscoped-scale`).
  - **`manyToMany` with join keys no longer requires `where` scoping.** Only the pure cross-product form (no `source.key`/`target.key`) still demands non-empty `where` filters on both sides. Shape errors now surface as structured 400s with guidance instead of raw 500s.
  - **Structured 408 on transaction timeouts.** Neo4j transactions run under a server-side time budget (default 55s, just under the 60s managed-gateway limit; configurable via `NEO4J_TRANSACTION_TIMEOUT_MS`). When the budget is exceeded the API answers 408 with actionable guidance instead of a generic 500 — or the gateway's body-less 504.
  - Relationship writes (attach, detach, create-many, delete-many) on managed instances are now metered consistently with the import path; external-DB and self-hosted projects are unaffected.
  - Bulk-relationships guide and REST reference updated to match.

  ### Validation migrated to Zod

  - **Core:** all REST request validation moved from Joi to Zod with byte-compatible behavior — unknown body keys are still tolerated and preserved, the `Request validation of body failed, because: ...` error format is unchanged, and acceptance/rejection semantics are locked in by a new black-box e2e suite (`validation.zod-migration`) plus unit smoke tests.
  - **Dashboard:** all forms moved from yup to Zod (`zodResolver`); `yup` and `joi` are dropped from the dependency tree.

  ### Dashboard UI

  - **Tailwind v4 migration** with a CSS-first generated theme (`theme:generate`), `@tailwindcss/vite`, and `tw-animate-css`; every element and component restyled against the new theme. The docs site moved to Tailwind v4 as well.
  - Record and property sheets refactored into docked side panels.
  - Colorful property type icons.

  ### Fixes and DX

  - Dev-mode startup now probes the actual configured bolt connection for readiness instead of guessing the Neo4j HTTP port, so remapped or multiple local instances no longer confuse the health check.
  - `.env.example` documents the new `NEO4J_TRANSACTION_TIMEOUT_MS` knob.

### Patch Changes

- Updated dependencies [cb1db5e]
  - @rushdb/javascript-sdk@2.8.0

## 2.7.0

### Minor Changes

- 772d881: ### Read-only API keys

  API keys now carry a permission level: **full access** (read & write, the default) or **read-only**. Read-only keys can query everything — search, labels, properties, relationships, aggregations, semantic search, exports — while every write endpoint is rejected with `403`, and the underlying database session is additionally opened in read-only mode as defense in depth. That makes read-only keys safe to embed in client-side code: public demos, dashboards, and prototypes can now query live data straight from the browser.

  - Dashboard: pick the permission level when creating a key; key lists show each key's level.
  - MCP server: automatically detects the key's access level and hides write tools for read-only keys, so agents only see what they can actually call.

  ### Bulk import: dramatically faster and more reliable

  `createMany` / `importJson` / `importCsv` previously paid a fixed multi-second overhead per request that grew with project size — on larger projects imports could hit the 30s transaction ceiling and fail outright. This release removes that overhead entirely (read-model refresh now runs after the response instead of inside the request transaction) and rewrites the `mergeBy` upsert match to use index-capable property lookups instead of a full per-row scan.

  In practice: batches that previously timed out now complete in seconds, concurrent bulk imports work, and upserts stay idempotent — verified end-to-end at tens-of-thousands-of-records scale. On top of that, the default server-side transaction budget was doubled from 30s to 60s (including the TTL cap for client-managed transactions), giving heavy operations twice the headroom.

  ### Clearer errors across the stack

  - Server-side transaction timeouts now return `408` with an actionable message instead of an opaque `400` with no body.
  - SDK errors now include the server's error message plus `status` and `body` fields on the thrown `Error` — no more bare `Error("400")`.
  - `POST /records` with a malformed body (e.g. a mis-named `data` field) now fails fast with a descriptive `400` validation error instead of a raw database `500`.
  - Fixed a crash where a dropped idle Postgres connection could take down a self-hosted instance; the connection pool now recovers automatically.

  ### Standalone e2e suite

  New self-provisioning end-to-end harness at the repo root: `pnpm test:e2e` spins up Neo4j + Postgres in Docker, builds and boots the platform, provisions credentials, runs the full platform + SDK test suites (including vector search and raw-query flows), and tears everything down. Point it at an existing stack with `E2E_BASE_URL`. All JavaScript SDK e2e suites moved from `packages/javascript-sdk/tests` into `e2e/sdk` and run against the SDK source.

### Patch Changes

- Updated dependencies [772d881]
  - @rushdb/javascript-sdk@2.7.0

## 2.6.1

### Patch Changes

- 54a0767: Update docs
- Updated dependencies [54a0767]
  - @rushdb/javascript-sdk@2.6.1

## 2.6.0

### Minor Changes

- 1c9a994: Refactor Dashboard UI, add query lab, saved queries, optimize performance

### Patch Changes

- Updated dependencies [1c9a994]
  - @rushdb/javascript-sdk@2.6.0

## 2.5.1

### Patch Changes

- 1736715: Update login and onboarding
- e04be41: Fix docker image build issues
- Updated dependencies [1736715]
- Updated dependencies [e04be41]
  - @rushdb/javascript-sdk@2.5.1

## 2.5.0

### Minor Changes

- 58c6a45: Add SSO auth path

### Patch Changes

- Updated dependencies [58c6a45]
  - @rushdb/javascript-sdk@2.5.0

## 2.4.1

### Patch Changes

- ffd47f2: Dashboard UI fixes
- Updated dependencies [ffd47f2]
  - @rushdb/javascript-sdk@2.4.1

## 2.4.0

### Minor Changes

- 5de0ef8: Stability improvements

### Patch Changes

- Updated dependencies [5de0ef8]
  - @rushdb/javascript-sdk@2.4.0

## Unreleased

### Patch Changes

- Sync query-builder prompt and SearchQuery spec with production AI SearchQuery tuning: root-label selection, related-label traversal, alias-backed related counts, comparative related-count ordering, alias-safe `groupBy`, ontology array metadata, and fuzzy named-reference matching.

## 2.3.3

### Patch Changes

- 913c5cb: Minor fixes
- Updated dependencies [913c5cb]
  - @rushdb/javascript-sdk@2.3.3

## 2.3.2

### Patch Changes

- d8f63d7: Add docs search and indexing flow speed up
- Updated dependencies [d8f63d7]
  - @rushdb/javascript-sdk@2.3.2

## 2.3.1

### Patch Changes

- 1db6db1: Docs update
- Updated dependencies [1db6db1]
  - @rushdb/javascript-sdk@2.3.1

## 2.3.0

### Minor Changes

- 7a519f2: Add edge properties support, indexes suggestions, and minor fixes

### Patch Changes

- Updated dependencies [7a519f2]
  - @rushdb/javascript-sdk@2.3.0

## 2.2.1

### Patch Changes

- ec32832: Fix titles of dashboard pages shown on browser tabs
- Updated dependencies [ec32832]
  - @rushdb/javascript-sdk@2.2.1

## 2.2.0

### Minor Changes

- 2e9a82a: Docs update and SDK DX improvements

### Patch Changes

- Updated dependencies [2e9a82a]
  - @rushdb/javascript-sdk@2.2.0

## 2.1.1

### Patch Changes

- 5ee52f8: SQL migrations sync fix
- 149a2da: Minor fixes
- Updated dependencies [5ee52f8]
- Updated dependencies [149a2da]
  - @rushdb/javascript-sdk@2.1.1

## 2.1.0

### Minor Changes

- 3000fa6: Add relationship patterns suggestions

### Patch Changes

- 5d65783: OpenAI MCP domain verification
- Updated dependencies [3000fa6]
- Updated dependencies [5d65783]
  - @rushdb/javascript-sdk@2.1.0

## 2.0.7

### Patch Changes

- 6e712a7: MCP refresh tokens fix
- Updated dependencies [6e712a7]
  - @rushdb/javascript-sdk@2.0.7

## 2.0.6

### Patch Changes

- c555b56: Minor docs update
- 72ee13f: Dashboard help panel improvements
- Updated dependencies [c555b56]
- Updated dependencies [72ee13f]
  - @rushdb/javascript-sdk@2.0.6

## 2.0.5

### Patch Changes

- eb50f23: Fix OAuth MCP Flow
- Updated dependencies [eb50f23]
  - @rushdb/javascript-sdk@2.0.5

## 2.0.4

### Patch Changes

- bc52537: MCP OAuth API improvements
- Updated dependencies [bc52537]
  - @rushdb/javascript-sdk@2.0.4

## 2.0.3

### Patch Changes

- 7fdb94a: Fix MCP auth flow
- Updated dependencies [7fdb94a]
  - @rushdb/javascript-sdk@2.0.3

## 2.0.2

### Patch Changes

- 52b5f5c: Fix mcp image
- fc652b5: Fix docker image build
- Updated dependencies [52b5f5c]
- Updated dependencies [fc652b5]
  - @rushdb/javascript-sdk@2.0.2

## 2.0.1

### Patch Changes

- b1a491a: Fix chunks size in dashboard distro
- Updated dependencies [b1a491a]
  - @rushdb/javascript-sdk@2.0.1

## 2.0.0

### Major Changes

- 07920fb: Move website out of monorepo
- 3b25fad: Major update: native sematic search, ontology api, agentic skills

### Minor Changes

- 1e0acac: Decoupling billing from a platform
- d3156cb: Add native vector support and docs update
- bba13b1: Add editing functionality in dashboard
- 5043f13: Add skills package
- 6631e4a: Introducing select clause to SearchQuery
- b351ce4: Refactor dashboard
- 7bfea19: Add tutorials and BYOV feature
- edd8598: Improve separation between os and cloud versions
- f1ac305: Add oauth and mcp improvements
- 0786d74: Update docs portal
- 1275daf: Update docs portal & minor dx improvements

### Patch Changes

- Updated dependencies [1e0acac]
- Updated dependencies [d3156cb]
- Updated dependencies [07920fb]
- Updated dependencies [bba13b1]
- Updated dependencies [5043f13]
- Updated dependencies [3b25fad]
- Updated dependencies [6631e4a]
- Updated dependencies [b351ce4]
- Updated dependencies [7bfea19]
- Updated dependencies [edd8598]
- Updated dependencies [f1ac305]
- Updated dependencies [0786d74]
- Updated dependencies [1275daf]
  - @rushdb/javascript-sdk@2.0.0

## 1.19.1

### Patch Changes

- 78e6672: Fix deduplication issue for nested upsert
- Updated dependencies [78e6672]
  - @rushdb/javascript-sdk@1.19.1

## 1.19.0

### Minor Changes

- 865ba18: Add merge/upsert for bulk importing or single record creation

### Patch Changes

- Updated dependencies [865ba18]
  - @rushdb/javascript-sdk@1.19.0

## 1.18.0

### Minor Changes

- 488c1d1: createMany & importJson separation plus minor export and import improvements

### Patch Changes

- Updated dependencies [488c1d1]
  - @rushdb/javascript-sdk@1.18.0

## 1.17.0

### Minor Changes

- 71ca63f: Add MCP Server package

### Patch Changes

- Updated dependencies [71ca63f]
  - @rushdb/javascript-sdk@1.17.0
