import type { AffiliateLink, Affiliates, Author, Category, Page, Post, Redirect, SiteSettings, Tag } from './types'

/**
 * Camada de dados: lê a API REST do Payload em tempo de build.
 * Tudo é buscado uma vez e reaproveitado entre as páginas (cache em memória).
 */
export const CMS_URL = (import.meta.env.CMS_URL ?? process.env.CMS_URL ?? 'http://localhost:3001').replace(/\/$/, '')

const cache = new Map<string, Promise<any>>()

async function api<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    cache.set(
      path,
      (async () => {
        const res = await fetch(`${CMS_URL}/api${path}`, { headers: { Accept: 'application/json' } })
        if (!res.ok) throw new Error(`CMS ${res.status} em ${path}`)
        return res.json()
      })(),
    )
  }
  return cache.get(path)!
}

async function all<T>(collection: string, query = ''): Promise<T[]> {
  const out: T[] = []
  let page = 1
  for (;;) {
    const data = await api<{ docs: T[]; hasNextPage: boolean }>(`/${collection}?limit=100&page=${page}&${query}`)
    out.push(...data.docs)
    if (!data.hasNextPage) break
    page++
  }
  return out
}

export const getSettings = () => api<SiteSettings>('/globals/site-settings?depth=1')
export const getAffiliates = () => api<Affiliates>('/globals/affiliates?depth=0')
export const getCategories = async () =>
  (await all<Category>('categories', 'sort=order&depth=0')).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
export const getTags = () => all<Tag>('tags', 'depth=0')
export const getStores = () => all<{ id: number; name: string }>('stores', 'depth=0')
export const getAffiliateLinks = () => all<AffiliateLink>('affiliate-links', 'depth=0')
export const getRedirects = () => all<Redirect>('redirects', 'depth=1')
export const getPages = () => all<Page>('pages', 'where[_status][equals]=published&depth=1')

export const getPosts = async (): Promise<Post[]> => {
  const posts = await all<Post>('posts', 'where[_status][equals]=published&sort=-publishedAt&depth=2')
  return posts.filter((p) => p.category && p.slug && p.publishedAt)
}

export const getAuthors = async (): Promise<Author[]> => {
  const posts = await getPosts()
  const map = new Map<number, Author>()
  for (const p of posts) for (const a of p.authors ?? []) if (a && typeof a === 'object') map.set(a.id, a)
  return [...map.values()]
}

/** Lojas e links de afiliado por id, para resolver blocos de preço. */
export const getLookups = async () => {
  const [stores, links, affiliates] = await Promise.all([getStores(), getAffiliateLinks(), getAffiliates()])
  return {
    stores: new Map(stores.map((s) => [s.id, s])),
    links: new Map(links.map((l) => [l.id, l])),
    affiliates,
  }
}
export type Lookups = Awaited<ReturnType<typeof getLookups>>

export const postPath = (p: Pick<Post, 'slug' | 'category'>) => `/${p.category.slug}/${p.slug}/`
export const categoryPath = (c: Pick<Category, 'slug'>) => `/${c.slug}/`
export const tagPath = (t: Pick<Tag, 'slug'>) => `/tag/${t.slug}/`
export const authorPath = (a: Pick<Author, 'slug'>) => `/autor/${a.slug}/`

export const mediaUrl = (url?: string | null) => (!url ? undefined : url.startsWith('http') ? url : `${CMS_URL}${url}`)
