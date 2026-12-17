import matter from 'gray-matter'
import type { ImportInput } from './importPost'

/**
 * Arquivo .md com frontmatter YAML. Os campos do frontmatter são os mesmos da API
 * (title, dek, category, format, tags, sources, priceTable…); o corpo é o markdown.
 */
export const parseMarkdownFile = (raw: string): ImportInput => {
  // Quebra de linha do Windows (\r\n) vira \n: senão o \r gruda no texto e as linhas de imagem não são reconhecidas
  const { data, content } = matter(raw.replace(/\r\n?/g, '\n'))
  // Datas só com dia viram meio-dia UTC, para não "voltar um dia" no fuso de Brasília
  const toISO = (v: unknown) => {
    if (v instanceof Date) return v.toISOString().endsWith('T00:00:00.000Z') ? v.toISOString().replace('T00:00:00.000Z', 'T12:00:00.000Z') : v.toISOString()
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return `${v}T12:00:00.000Z`
    return v as string | undefined
  }
  const input = { ...(data as Partial<ImportInput>), markdown: content.trim() } as ImportInput
  input.dataAsOf = toISO(input.dataAsOf)
  input.scheduledFor = toISO(input.scheduledFor)
  if (input.priceTable) input.priceTable.surveyDate = toISO(input.priceTable.surveyDate)
  if (input.cardValue) input.cardValue.surveyDate = toISO(input.cardValue.surveyDate)
  return input
}
