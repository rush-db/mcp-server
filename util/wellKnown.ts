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

import type { Handler, Hono } from 'hono'

export const OPENAI_APPS_CHALLENGE_PATH = '/.well-known/openai-apps-challenge'

/**
 * Where clients look for the protected resource metadata (RFC 9728): the
 * path-suffixed form for the /mcp resource, the bare one, and the variant some
 * clients build by appending to the MCP URL.
 */
export const PROTECTED_RESOURCE_PATHS = [
  '/.well-known/oauth-protected-resource/mcp',
  '/.well-known/oauth-protected-resource',
  '/mcp/.well-known/oauth-protected-resource'
]

/**
 * Protected resource metadata for the MCP endpoint. `resource` is the URL
 * clients call (and request tokens for); `authorization_servers` is this
 * server's origin, which is exactly the issuer in the authorization server
 * metadata it serves (the platform's, rewritten to this origin).
 */
export function protectedResourceMetadata(origin: string) {
  const base = origin.replace(/\/+$/, '')
  return {
    resource: `${base}/mcp`,
    authorization_servers: [base],
    scopes_supported: ['records:read', 'records:write'],
    bearer_methods_supported: ['header'],
    resource_documentation: 'https://docs.rushdb.com/connect/mcp'
  }
}

/**
 * Registers the /.well-known routes. Routes this server answers itself must be
 * registered before the catch-all that proxies the rest to platform/core, or the
 * proxy claims them.
 *
 * With `origin`, the protected resource metadata is served here too; without
 * it those paths fall through to the proxy.
 *
 * The OpenAI domain verification token comes from OPENAI_APPS_CHALLENGE_TOKEN
 * (each portal draft issues a new one). It is served as plain text; without it
 * the path returns 404.
 */
export function registerWellKnownRoutes(
  app: Hono,
  proxy: Handler,
  challengeToken = process.env.OPENAI_APPS_CHALLENGE_TOKEN,
  origin?: string
) {
  const token = challengeToken?.trim()
  app.get(OPENAI_APPS_CHALLENGE_PATH, (c) => (token ? c.text(token) : c.notFound()))
  if (origin) {
    const metadata = protectedResourceMetadata(origin)
    for (const path of PROTECTED_RESOURCE_PATHS) app.get(path, (c) => c.json(metadata))
  }
  app.get('/.well-known/*', proxy)
}
