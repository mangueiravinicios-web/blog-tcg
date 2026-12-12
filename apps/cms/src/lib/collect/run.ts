import { readSource, type FeedItem } from './feeds'
import { SOURCES } from './sources'

/** Lê todas as fontes (direto ou pelo Google Notícias) e devolve as manchetes das últimas `maxAgeH` horas. */
export const collectHeadlines = async (maxAgeH = 36) => {
  const results = await Promise.allSettled(SOURCES.map((s) => readSource(s)))
  const items: FeedItem[] = []
  const report: string[] = []
  results.forEach((r, i) => {
    const name = SOURCES[i].name
    if (r.status === 'fulfilled') {
      items.push(...r.value.items.slice(0, 20))
      if (r.value.via === 'google') report.push(`${name}: pelo Google Notícias`)
    } else report.push(`${name}: indisponível (${(r.reason as Error).message})`)
  })
  const cutoff = Date.now() - maxAgeH * 3600_000
  const fresh = items.filter((i) => !i.date || Number.isNaN(Date.parse(i.date)) || Date.parse(i.date) >= cutoff)
  const leads = fresh.map((i) => ({
    title: i.title,
    url: i.url.includes('news.google.com') ? i.url : i.url.replace(/[?#].*$/, ''),
    source: i.source.name,
    language: i.source.lang,
    summary: i.summary,
    channel: 'feed',
  }))
  return { leads, report }
}
