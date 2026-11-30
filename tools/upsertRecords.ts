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

import { createOptions, writeRecords } from './bulkCreateRecords.js'

export async function upsertRecords({
  label,
  data,
  mergeBy,
  mergeStrategy = 'append',
  transactionId,
  options
}: {
  label: string
  data: Record<string, any>[]
  mergeBy: string[]
  mergeStrategy?: 'append' | 'rewrite'
  transactionId?: string
  options?: { returnResult?: boolean; skipEmptyValues?: boolean }
}) {
  if (!Array.isArray(mergeBy)) {
    throw new Error(
      'upsertRecords needs mergeBy: the fields that identify an existing record, e.g. ["email"] ([] matches on every key).'
    )
  }
  return writeRecords({
    label,
    data,
    transactionId,
    options: { ...createOptions(options), mergeBy, mergeStrategy },
    verb: 'upserted'
  })
}
