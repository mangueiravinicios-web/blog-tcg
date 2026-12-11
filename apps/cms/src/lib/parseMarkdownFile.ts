import matter from 'gray-matter'
import type { ImportInput } from './importPost'

/**
 * Arquivo .md com frontmatter YAML. Os campos do frontmatter são os mesmos da API
 * (title, dek, category, format, tags, sources, priceTable…); o corpo é o markdown.
 */
export const parseMarkdownFile = (raw: string): ImportInput => {
  const { data, content } = matter(raw)
  const toISO = (v: unknown) => (v instanceof Date ? v.toISOString() : (v as string | undefined))
  const input = { ...(data as Partial<ImportInput>), markdown: content.trim() } as ImportInput
  input.dataAsOf = toISO(input.dataAsOf)
  input.scheduledFor = toISO(input.scheduledFor)
  if (input.priceTable) input.priceTable.surveyDate = toISO(input.priceTable.surveyDate)
  return input
}
