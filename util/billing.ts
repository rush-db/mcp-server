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

// ─── RushDB Cloud billing refusals ───────────────────────────────────────────
//
// RushDB Cloud meters AI work (Smart Search, managed embeddings, relationship
// analysis) in AI credits and refuses a request that would go over a limit:
//   402 billing_blocked  creditsNeeded/creditsLeft — the plan's AI credits are used
//                        up (Free) or the workspace spend cap is reached (paid);
//                        other reasons (storage full, past due) carry no credits
//   429 ai_daily_cap     limit/resetAt — the project's AI credits for the UTC day
//   413 ai_input_too_large  estimatedTokens/maxTokens — too much input for one call
// A self-hosted engine never sends these.

const NON_AI_HINT = 'Tools that do not use AI credits (find, create, update) still work.'

/** The response body of an SDK error (the Cloud API sends the fields flat). */
function bodyOf(error: Record<string, any>): Record<string, any> {
  const body = error.body && typeof error.body === 'object' ? error.body : {}
  return body.error && typeof body.error === 'object' ? { ...body, ...body.error } : body
}

function statusOf(error: Record<string, any>): number | undefined {
  if (typeof error.status === 'number') return error.status
  const match = /^(\d{3})(?:\s|$)/.exec(String(error.message ?? '').trim())
  return match ? Number(match[1]) : undefined
}

const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`)

/** What the call needed against what is left, when the server said. */
function creditsNote(body: Record<string, any>): string {
  const needed = num(body.creditsNeeded)
  const left = num(body.creditsLeft)
  if (needed === undefined && left === undefined) return ''
  const parts = [
    needed !== undefined && `this request needs about ${needed} credit${needed === 1 ? '' : 's'}`,
    left !== undefined && `${left} left`
  ].filter(Boolean)
  return ` (${parts.join(', ')})`
}

/**
 * A message the model can relay for a RushDB Cloud credits or billing refusal:
 * what happened, when it resets, and what the user can do. Undefined for any
 * other error.
 */
export function describeBillingError(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined
  const e = error as Record<string, any>
  const status = statusOf(e)
  const body = bodyOf(e)
  const reason = typeof body.reason === 'string' ? body.reason : undefined

  if (status === 429 && reason === 'ai_daily_cap') {
    const limit = num(body.limit)
    const resetAt = typeof body.resetAt === 'string' ? body.resetAt : undefined
    return (
      `Daily AI limit reached (429): this project used ${limit !== undefined ? `its ${limit} AI credits` : 'its AI credits'} for today (days run in UTC)` +
      `${creditsNote(body)}. Nothing ran. ` +
      (resetAt ? `It resets at ${resetAt}; retry after that. ` : 'It resets at midnight UTC; retry after that. ') +
      `A higher plan has a higher daily limit. ${NON_AI_HINT}`
    )
  }

  if (status === 413 && reason === 'ai_input_too_large') {
    const estimated = num(body.estimatedTokens)
    const max = num(body.maxTokens)
    const size =
      estimated !== undefined && max !== undefined ? ` (about ${estimated} tokens; one request allows ${max})` : ''
    return (
      `Too large for one AI request (413): ${String(body.message ?? 'The input is too large for one AI request').replace(/\.$/, '')}${size}. ` +
      'Nothing ran. Answer the question with getSchemaMarkdown and findRecords instead.'
    )
  }

  if (status === 402) {
    const note = creditsNote(body)
    if (reason === 'free_ai_exhausted' || (reason === undefined && note)) {
      return (
        `AI credits used up (402): this month's AI credits on the plan are used up${note}. Nothing ran. ` +
        `Upgrade the plan in the RushDB dashboard (Billing) to continue; the allowance also renews each month. ${NON_AI_HINT}`
      )
    }
    if (reason === 'spend_cap_reached' && note) {
      return (
        `AI credits used up (402): the workspace reached its spend cap${note}. Nothing ran. ` +
        `A workspace owner can raise the spend cap in the RushDB dashboard (Billing). ${NON_AI_HINT}`
      )
    }
    const message =
      typeof body.message === 'string' && body.message ?
        body.message
      : 'The workspace billing plan does not allow this operation.'
    return (
      `Payment required (402): ${sentence(message)} Nothing was done. ` +
      'A workspace owner can resolve it in the RushDB dashboard (Billing).'
    )
  }

  return undefined
}
