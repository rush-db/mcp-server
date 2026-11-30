import { beforeEach, describe, expect, it, vi } from 'vitest'

const sent: Array<{ method: string; params: any }> = []

const record = (method: string) => async (params: any) => {
  sent.push({ method, params })
  return { id: 'r1', data: params.data }
}
const write = (method: string) => async (params: any) => {
  sent.push({ method, params })
  const data = params.data.map((row: any, i: number) => ({ id: `r${i}`, data: row }))
  return { data, total: data.length }
}

vi.mock('../util/db.js', () => ({
  isDirectMode: () => false,
  db: {
    records: { create: record('create'), createMany: write('createMany'), importJson: write('importJson') }
  }
}))

beforeEach(() => {
  sent.length = 0
})

describe('create-only record tools', () => {
  it('createRecord sends no merge options', async () => {
    const { createRecord } = await import('../tools/createRecord.js')
    await createRecord({ label: 'User', data: { email: 'a@b.c' } })
    expect(sent).toEqual([{ method: 'create', params: { label: 'User', data: { email: 'a@b.c' } } }])
  })

  it.each([
    ['createRecord', { mergeBy: ['email'] }],
    ['createRecord', { mergeStrategy: 'rewrite' }],
    ['createRecord', { merge: true }],
    ['bulkCreateRecords', { merge: true }],
    ['bulkCreateRecords', { merge: false }],
    ['bulkCreateRecords', { mergeBy: [], returnResult: true }]
  ])('%s refuses old merge options %j and writes nothing', async (tool, options) => {
    const { createRecord } = await import('../tools/createRecord.js')
    const { bulkCreateRecords } = await import('../tools/bulkCreateRecords.js')
    const call =
      tool === 'createRecord' ?
        createRecord({ label: 'User', data: { email: 'a@b.c' }, options })
      : bulkCreateRecords({ label: 'User', data: [{ email: 'a@b.c' }], options: options as any })
    await expect(call).rejects.toThrow(/only creates new records.*Nothing was written.*upsertRecords/)
    expect(sent).toEqual([])
  })

  it('bulkCreateRecords forwards only returnResult and skipEmptyValues', async () => {
    const { bulkCreateRecords } = await import('../tools/bulkCreateRecords.js')
    const options = { skipEmptyValues: true, unknown: 1 } as any
    await bulkCreateRecords({ label: 'User', data: [{ n: 1 }], options })
    await bulkCreateRecords({ label: 'Order', data: [{ n: 1, line: { sku: 'a' } }], options })
    expect(sent.map((call) => [call.method, call.params.options])).toEqual([
      ['createMany', { skipEmptyValues: true, returnResult: true }],
      ['importJson', { skipEmptyValues: true, returnResult: true }]
    ])
  })
})

describe('upsertRecords', () => {
  it('sends mergeBy with the append strategy by default', async () => {
    const { upsertRecords } = await import('../tools/upsertRecords.js')
    const result = await upsertRecords({ label: 'User', data: [{ email: 'a@b.c', name: 'A' }], mergeBy: ['email'] })
    expect(sent[0]).toEqual({
      method: 'createMany',
      params: {
        label: 'User',
        data: [{ email: 'a@b.c', name: 'A' }],
        options: { mergeBy: ['email'], mergeStrategy: 'append', returnResult: true }
      }
    })
    expect(result.message).toBe("Successfully upserted 1 records with label 'User'")
  })

  it('passes rewrite and nested rows through importJson', async () => {
    const { upsertRecords } = await import('../tools/upsertRecords.js')
    await upsertRecords({
      label: 'Order',
      data: [{ no: 1, line: { sku: 'x' } }],
      mergeBy: [],
      mergeStrategy: 'rewrite',
      options: { returnResult: false }
    })
    expect(sent[0].method).toBe('importJson')
    expect(sent[0].params.options).toEqual({ mergeBy: [], mergeStrategy: 'rewrite', returnResult: false })
  })

  it('takes merge settings only from its own arguments', async () => {
    const { upsertRecords } = await import('../tools/upsertRecords.js')
    await upsertRecords({ label: 'User', data: [{ n: 1 }], mergeBy: ['n'], options: { merge: true } as any })
    expect(sent[0].params.options).toEqual({ mergeBy: ['n'], mergeStrategy: 'append', returnResult: true })
  })

  it('needs mergeBy', async () => {
    const { upsertRecords } = await import('../tools/upsertRecords.js')
    await expect(upsertRecords({ label: 'User', data: [{ n: 1 }] } as any)).rejects.toThrow(/needs mergeBy/)
    expect(sent).toEqual([])
  })
})
