import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

describe('published package', () => {
  // build/ bundles every dependency; anything listed here is downloaded by every
  // cold `npx -y @rushdb/mcp-server` and slows client startup.
  it('has no runtime dependencies', () => {
    expect(pkg.dependencies ?? {}).toEqual({})
  })

  it('keeps the rushdb-mcp bin', () => {
    expect(pkg.bin).toEqual({ 'rushdb-mcp': './build/index.js' })
  })
})
