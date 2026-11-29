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

import SEARCH_QUERY_SPEC from '../searchQuerySpec.js'

type SectionInfo = {
  number: number
  slugs: string[]
  when: string
}

// One line per section on when to read it, and the slugs it answers to. The
// section text and titles come from SEARCH_QUERY_SPEC itself.
const SECTION_INFO: SectionInfo[] = [
  {
    number: 0,
    slugs: ['overview', 'shape', 'query'],
    when: 'The SearchQuery shape, root-label rule and the limit rules that make metrics wrong. Read first.'
  },
  {
    number: 1,
    slugs: ['where', 'filter', 'filters', 'traversal', 'operators'],
    when: 'Any filter: operators by type, dates and times, points, $exists/$type, $and/$or/$not, relationship traversal, $id.'
  },
  {
    number: 2,
    slugs: ['select', 'aggregate', 'aggregation'],
    when: 'Computing values: $sum/$avg/$min/$max/$count/$collect/$timeBucket and late ordering.'
  },
  { number: 3, slugs: ['groupby', 'group', 'grouping'], when: 'Grouped results: dimensional groupBy and self-group.' },
  { number: 4, slugs: ['collect', 'nested'], when: 'Gathering related records into arrays or nested structures.' },
  { number: 5, slugs: ['limit', 'limits', 'pagination'], when: 'Whether to set limit for a given query mode.' },
  {
    number: 6,
    slugs: ['metric-fields', 'metrics', 'related-metrics'],
    when: 'The metric lives on a related label rather than the root.'
  },
  { number: 7, slugs: ['range', 'distribution', 'histogram'], when: 'Ranges, buckets and value distributions.' },
  { number: 8, slugs: ['multi-label', 'multilabel'], when: 'Distributions that filter across several labels.' },
  { number: 9, slugs: ['enum', 'values', 'normalization'], when: 'Matching user-typed values to stored enum spellings.' },
  {
    number: 10,
    slugs: ['relationships', 'relationship', 'paths', 'path', 'hops', 'cycle'],
    when: 'Relationship and path questions: multi-hop traversal, variable-length hops, $cycle.'
  },
  {
    number: 11,
    slugs: ['nl', 'translation', 'natural-language'],
    when: 'Quick mapping from phrases ("after", "between", "contains") to where operators.'
  },
  {
    number: 12,
    slugs: ['checklist', 'validation', 'validate'],
    when: 'Check a built query before sending it.'
  },
  { number: 13, slugs: ['examples', 'example', 'patterns'], when: 'Annotated example queries for common patterns.' },
  {
    number: 14,
    slugs: ['where-by-tool', 'resource-where', 'tools'],
    when: 'What where applies to in findRelationships, findLabels, findProperties, exportRecords and bulkDeleteRecords.'
  }
]

export type SpecSection = { number: number; title: string; slugs: string[]; when: string; text: string }

const HEADING = /^━+\n§(\d+)\) (.+)\n━+\n/gm

/** Splits the spec into §0 (everything before §1) and its numbered sections. */
function parseSections(spec: string): SpecSection[] {
  const marks = [...spec.matchAll(HEADING)].map((m) => ({
    number: Number(m[1]),
    title: m[2].trim(),
    start: m.index ?? 0
  }))
  const info = new Map(SECTION_INFO.map((s) => [s.number, s]))
  const sections: SpecSection[] = []
  const preamble = spec.slice(0, marks[0]?.start ?? spec.length).trimEnd()
  sections.push({
    number: 0,
    title: 'OVERVIEW — SEARCHQUERY SHAPE AND CRITICAL LIMITS',
    slugs: info.get(0)?.slugs ?? [],
    when: info.get(0)?.when ?? '',
    text: preamble
  })
  marks.forEach((mark, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].start : spec.length
    sections.push({
      number: mark.number,
      title: mark.title,
      slugs: info.get(mark.number)?.slugs ?? [],
      when: info.get(mark.number)?.when ?? '',
      text: spec.slice(mark.start, end).trimEnd()
    })
  })
  return sections
}

export const SPEC_SECTIONS = parseSections(SEARCH_QUERY_SPEC)

const PLACEHOLDER_NOTE =
  'Label, field and relationship names in this section are placeholders: take real names from getSchemaMarkdown, never from these examples.'

export function specTableOfContents(): string {
  const rows = SPEC_SECTIONS.map(
    (s) => `| ${s.number} | ${s.title} | ${s.when} | ${s.slugs[0] ? `"${s.slugs[0]}"` : ''} |`
  )
  return [
    'RushDB SearchQuery spec: table of contents.',
    'Request one section with getSearchQuerySpec({ section: <number or slug> }), e.g. { section: "where" } or { section: 3 }.',
    'Read only the sections the query needs; { section: "all" } returns the full text (about 46 KB, which some clients truncate).',
    '',
    '| § | Section | Read it when | Slug |',
    '|---|---|---|---|',
    ...rows
  ].join('\n')
}

/** Finds a section by number ("3", 3, "§3") or slug ("where", "groupBy"). */
export function findSpecSection(section: string | number): SpecSection | undefined {
  const key = String(section).trim().toLowerCase().replace(/^§/, '')
  if (/^\d+$/.test(key)) return SPEC_SECTIONS.find((s) => s.number === Number(key))
  const slug = key.replace(/[\s_]+/g, '-')
  return SPEC_SECTIONS.find((s) => s.slugs.includes(slug) || s.slugs.includes(slug.replace(/-/g, '')))
}

export async function getSearchQuerySpec(params: { section?: string | number } = {}) {
  const { section } = params
  if (section === undefined || section === null || String(section).trim() === '') {
    return { spec: specTableOfContents() }
  }
  if (String(section).trim().toLowerCase() === 'all') {
    return { spec: SEARCH_QUERY_SPEC as string }
  }
  const found = findSpecSection(section)
  if (!found) {
    throw new Error(
      `Unknown spec section "${section}". Use a number 0–${SPEC_SECTIONS.length - 1}, a slug ` +
        `(${SPEC_SECTIONS.map((s) => s.slugs[0]).join(', ')}) or "all". Call getSearchQuerySpec with no section for the table of contents.`
    )
  }
  const note = found.number === 0 ? '' : `${PLACEHOLDER_NOTE}\n\n`
  return { spec: `${note}${found.text}` }
}
