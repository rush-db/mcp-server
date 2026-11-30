import { describe, expect, it } from 'vitest'
import { describeBillingError } from '../util/billing.js'

// Like the SDK: status and the parsed body on the error, message "<status> <server message>".
const httpError = (status: number, body: Record<string, unknown>) =>
  Object.assign(new Error(`${status} ${body.message}`), { status, body, code: body.code })

describe('describeBillingError', () => {
  it('explains used-up Free plan credits with the upgrade hint', () => {
    const text = describeBillingError(
      httpError(402, {
        statusCode: 402,
        message: "This month's AI credits on the Free plan are used up. Upgrade the plan to continue.",
        reason: 'free_ai_exhausted',
        code: 'billing_blocked',
        creditsNeeded: 1,
        creditsLeft: 0
      })
    )
    expect(text).toMatch(/^AI credits used up \(402\)/)
    expect(text).toMatch(/needs about 1 credit, 0 left/)
    expect(text).toMatch(/Nothing ran/)
    expect(text).toMatch(/Upgrade the plan/)
  })

  it('points a reached spend cap to the workspace owner', () => {
    const text = describeBillingError(
      httpError(402, {
        message: 'The workspace spend cap is reached. Raise the spend cap to continue.',
        reason: 'spend_cap_reached',
        creditsNeeded: 3,
        creditsLeft: 1
      })
    )
    expect(text).toMatch(/spend cap \(this request needs about 3 credits, 1 left\)/)
    expect(text).toMatch(/raise the spend cap/)
  })

  it('relays other 402 reasons with the server message', () => {
    const text = describeBillingError(
      httpError(402, { message: 'A payment is past due. Update the payment method to continue.', reason: 'past_due' })
    )
    expect(text).toBe(
      'Payment required (402): A payment is past due. Update the payment method to continue. Nothing was done. ' +
        'A workspace owner can resolve it in the RushDB dashboard (Billing).'
    )
  })

  it('says when the daily cap resets', () => {
    const text = describeBillingError(
      httpError(429, {
        message: 'This project used its 50 AI credits for today. It resets at 2026-12-01T00:00:00.000Z.',
        reason: 'ai_daily_cap',
        code: 'billing_blocked',
        limit: 50,
        resetAt: '2026-12-01T00:00:00.000Z',
        creditsNeeded: 1,
        creditsLeft: 0
      })
    )
    expect(text).toMatch(/^Daily AI limit reached \(429\): this project used its 50 AI credits for today/)
    expect(text).toMatch(/It resets at 2026-12-01T00:00:00.000Z; retry after that/)
  })

  it('explains an AI input that is too large', () => {
    const text = describeBillingError(
      httpError(413, {
        message: 'The project schema is too large for one AI request.',
        reason: 'ai_input_too_large',
        estimatedTokens: 250000,
        maxTokens: 200000
      })
    )
    expect(text).toBe(
      'Too large for one AI request (413): The project schema is too large for one AI request (about 250000 tokens; one request allows 200000). ' +
        'Nothing ran. Answer the question with getSchemaMarkdown and findRecords instead.'
    )
  })

  it('leaves other errors alone', () => {
    expect(describeBillingError(httpError(429, { message: 'Too many requests' }))).toBeUndefined()
    expect(describeBillingError(httpError(413, { message: 'Body too large' }))).toBeUndefined()
    expect(describeBillingError(new Error('400 bad'))).toBeUndefined()
    expect(describeBillingError('402')).toBeUndefined()
  })
})
