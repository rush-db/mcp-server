/**
 * Runs the built server (build/index.js, from `pnpm build`) the way an MCP
 * client does, over stdio.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport, getDefaultEnvironment } from '@modelcontextprotocol/sdk/client/stdio.js'
import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/sdk/types.js'

const SERVER = fileURLToPath(new URL('../build/index.js', import.meta.url))
const NEWER_PROTOCOL = '2026-07-28'

let transport: StdioClientTransport | undefined

beforeAll(() => {
  if (!existsSync(SERVER)) throw new Error(`${SERVER} is missing; run pnpm build first`)
})

afterEach(async () => {
  await transport?.close()
  transport = undefined
})

function start(env: Record<string, string> = {}) {
  transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER],
    env: { ...getDefaultEnvironment(), ...env },
    stderr: 'pipe'
  })
  return transport
}

/** Sends raw JSON-RPC requests and resolves each response by id. */
function rawSession(t: StdioClientTransport) {
  const pending = new Map<number, (message: any) => void>()
  t.onmessage = (message: any) => {
    if (message.id !== undefined) pending.get(message.id)?.(message)
  }
  let nextId = 1
  return {
    request(method: string, params?: unknown) {
      const id = nextId++
      const response = new Promise<any>((resolve) => pending.set(id, resolve))
      void t.send({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) } as any)
      return response
    },
    notify(method: string) {
      return t.send({ jsonrpc: '2.0', method } as any)
    }
  }
}

describe('MCP handshake', () => {
  it('answers a client that offers a newer protocol version than it knows', async () => {
    expect(SUPPORTED_PROTOCOL_VERSIONS).not.toContain(NEWER_PROTOCOL)
    const t = start()
    await t.start()
    const session = rawSession(t)

    const init = await session.request('initialize', {
      protocolVersion: NEWER_PROTOCOL,
      capabilities: {},
      clientInfo: { name: 'protocol-test', version: '1.0.0' }
    })
    expect(init.error).toBeUndefined()
    expect(init.result.protocolVersion).toBe(LATEST_PROTOCOL_VERSION)
    expect(init.result.serverInfo.name).toBe('rushdb-mcp-server')

    await session.notify('notifications/initialized')
    const list = await session.request('tools/list')
    expect(list.result.tools.map((tool: any) => tool.name)).toContain('getSearchQuerySpec')
  }, 20_000)

  it('negotiates with the SDK client', async () => {
    const client = new Client({ name: 'protocol-test', version: '1.0.0' })
    await client.connect(start())
    expect(client.getServerVersion()?.name).toBe('rushdb-mcp-server')
    const toc = await client.callTool({ name: 'getSearchQuerySpec', arguments: {} })
    expect((toc.content as any)[0].text).toContain('table of contents')
    await client.close()
  }, 20_000)
})

describe('command line', () => {
  const run = (args: string[], env: Record<string, string> = {}) =>
    spawnSync(process.execPath, [SERVER, ...args], {
      env: { PATH: process.env.PATH ?? '', ...env },
      encoding: 'utf8',
      input: '',
      timeout: 15_000
    })

  it('prints help and the version, and exits', () => {
    const help = run(['--help'])
    expect(help.status).toBe(0)
    expect(help.stdout).toContain('RUSHDB_ENGINE_URL')
    const version = run(['--version'])
    expect(version.status).toBe(0)
    expect(version.stdout.trim()).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('stops at once in direct mode without engine settings', () => {
    const result = run([], { RUSHDB_MODE: 'direct' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('RUSHDB_MODE=direct requires RUSHDB_ENGINE_URL and RUSHDB_ENGINE_TOKEN')
  })

  it('stops at once in direct mode when no engine answers', () => {
    const started = Date.now()
    const result = run([], {
      RUSHDB_MODE: 'direct',
      RUSHDB_ENGINE_URL: 'http://127.0.0.1:9',
      RUSHDB_ENGINE_TOKEN: 'token'
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('cannot reach the RushDB engine at http://127.0.0.1:9')
    expect(Date.now() - started).toBeLessThan(10_000)
  })
})
