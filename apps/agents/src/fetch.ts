import { XMLParser } from 'fast-xml-parser'
import { parseHTML } from 'linkedom'
import { Readability } from '@mozilla/readability'
import type { Source } from './sources'

const UA = 'Mozilla/5.0 (compatible; BlogTCGBot/1.0; +https://github.com/mangueiravinicios-web/blog-tcg)'

export const get = async (url: string, timeoutMs = 15_000) => {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(timeoutMs), redirect: 'follow' })
  if (!res.ok) throw new Error(`${res.status} em ${url}`)
  return { text: await res.text(), url: res.url, type: res.headers.get('content-type') ?? '' }
}

export type FeedItem = { source: Source; title: string; url: string; date?: string; summary?: string }

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text' })
const txt = (v: any): string => (typeof v === 'string' ? v : v?.['#text'] ?? '')
const arr = <T,>(v: T | T[] | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])

const parseFeed = (body: string, source: Source): FeedItem[] => {
  const doc = xml.parse(body)
  const rss = arr(doc?.rss?.channel?.item).map((i: any) => ({
    source,
    title: txt(i.title).trim(),
    url: txt(i.link).trim(),
    date: txt(i.pubDate) || txt(i['dc:date']),
    summary: txt(i.description).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400),
  }))
  const atom = arr(doc?.feed?.entry).map((e: any) => ({
    source,
    title: txt(e.title).trim(),
    url: (arr(e.link).find((l: any) => !l['@rel'] || l['@rel'] === 'alternate') as any)?.['@href'] ?? '',
    date: txt(e.updated) || txt(e.published),
    summary: txt(e.summary).replace(/<[^>]+>/g, ' ').trim().slice(0, 400),
  }))
  return [...rss, ...atom].filter((i) => i.title && i.url)
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12 }
const iso = (y: number, m: number, d = 1) => (y > 2000 && m >= 1 && m <= 12 && d >= 1 && d <= 31 ? new Date(Date.UTC(y, m - 1, d, 12)).toISOString() : undefined)

/** Data a partir do texto perto do link (2026.12.11, 11/12/2026, Dec 8, 2026, 12.2024) ou do endereço (/2026/12/). */
export const sniffDate = (url: string, text: string): string | undefined => {
  let m = text.match(/\b(\d{4})[./-](\d{1,2})[./-](\d{1,2})\b/)
  if (m) return iso(+m[1], +m[2], +m[3])
  m = text.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/)
  if (m) return iso(+m[3], +m[2], +m[1])
  m = text.match(/\b([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})\b/)
  if (m && MONTHS[m[1].toLowerCase()]) return iso(+m[3], MONTHS[m[1].toLowerCase()], +m[2])
  m = url.match(/\/(\d{4})\/(\d{2})\//)
  if (m) return iso(+m[1], +m[2])
  m = text.match(/\b(\d{2})\.(\d{4})\b/)
  if (m) return iso(+m[2], +m[1])
  return undefined
}

/** Sites sem feed: lê a página de notícias (com o mesmo robô identificado) e transforma os links de matéria em itens. */
const readList = async (source: Source): Promise<FeedItem[]> => {
  const page = await get(source.list!.url, 20_000)
  const { document } = parseHTML(page.text)
  const byUrl = new Map<string, { title: string; context: string }>()
  for (const a of document.querySelectorAll('a[href]')) {
    let url: string
    try {
      url = new URL(a.getAttribute('href')!, page.url).toString().replace(/#.*$/, '')
    } catch {
      continue
    }
    if (!source.list!.link.test(url)) continue
    const title = (a.textContent ?? '').replace(/\s+/g, ' ').trim()
    // Contexto: o bloco em volta do link (onde costuma estar a data)
    let box: any = a
    for (let i = 0; i < 3 && box?.parentElement; i++) box = box.parentElement
    const context = (box?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 600)
    const prev = byUrl.get(url)
    const useful = title.length > 12 && !/^\d|coment|comment|leia mais|read more|saiba mais/i.test(title)
    if (!prev) byUrl.set(url, { title: useful ? title : '', context })
    else if (useful && title.length > prev.title.length) prev.title = title
  }
  const items: FeedItem[] = []
  for (const [url, v] of byUrl) {
    const title = v.title || decodeURIComponent(url.split('/').filter(Boolean).pop() ?? '').replace(/\.html$/, '').replace(/^\d+_/, '').replace(/[-_]+/g, ' ')
    const summary = v.context.replace(title, '').trim().slice(0, 400)
    items.push({ source, title: title.slice(0, 200), url, date: sniffDate(url, v.context), summary })
  }
  if (!items.length) throw new Error(`nenhuma matéria encontrada em ${source.list!.url}`)
  return items.slice(0, 20)
}

/** Lê o feed da fonte (ou descobre o feed pela página inicial, ou lê a página de notícias). */
export const readSource = async (source: Source): Promise<{ items: FeedItem[]; feedUrl: string }> => {
  if (source.list) {
    const items = await readList(source)
    return { items: source.mustMatch ? items.filter((i) => source.mustMatch!.test(`${i.title} ${i.summary}`)) : items, feedUrl: source.list.url }
  }
  const candidates = [source.feed].filter(Boolean) as string[]
  if (!candidates.length) {
    const home = await get(source.home)
    const { document } = parseHTML(home.text)
    for (const l of document.querySelectorAll('link[rel="alternate"]')) {
      const t = l.getAttribute('type') ?? ''
      if (/rss|atom/.test(t)) candidates.push(new URL(l.getAttribute('href')!, home.url).toString())
    }
    if (!candidates.length) candidates.push(new URL('/feed', source.home).toString())
  }
  let lastErr: unknown
  for (const feedUrl of candidates) {
    try {
      const body = await get(feedUrl)
      const items = parseFeed(body.text, source)
      if (items.length) return { items: source.mustMatch ? items.filter((i) => source.mustMatch!.test(`${i.title} ${i.summary}`)) : items, feedUrl }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr ?? new Error('nenhum feed encontrado')
}

const htmlToText = (html: string) =>
  html
    .replace(/<\/(p|h[1-6]|li|div|tr|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>(?!\n)/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim()

export type Article = { url: string; title: string; text: string; image?: string; published?: string }

/** Baixa a matéria e extrai só o texto principal (Readability). */
export const readArticle = async (url: string): Promise<Article> => {
  const page = await get(url)
  const { document } = parseHTML(page.text)
  const meta = (p: string) => document.querySelector(`meta[property="${p}"], meta[name="${p}"]`)?.getAttribute('content') ?? undefined
  const parsed = new Readability(document as any).parse()
  return {
    url: page.url,
    title: parsed?.title ?? meta('og:title') ?? '',
    text: htmlToText(parsed?.content ?? '').slice(0, 20_000),
    image: meta('og:image'),
    published: meta('article:published_time'),
  }
}
