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

/** Lê o feed da fonte (ou descobre o feed pela página inicial). */
export const readSource = async (source: Source): Promise<{ items: FeedItem[]; feedUrl: string }> => {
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
