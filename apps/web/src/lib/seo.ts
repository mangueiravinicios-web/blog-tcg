/** Tag com menos posts que isso é página fina: noindex e fora do sitemap. */
export const TAG_MIN_POSTS = 3
import { authorPath, categoryPath, mediaUrl, postPath } from './cms'
import type { Author, Category, Post, SiteSettings } from './types'

export const absolute = (site: SiteSettings, path: string) => new URL(path, site.siteUrl.replace(/\/?$/, '/')).toString()

export const organization = (site: SiteSettings) => ({
  '@type': 'NewsMediaOrganization',
  '@id': absolute(site, '/#organizacao'),
  name: site.siteName,
  url: absolute(site, '/'),
  description: site.description,
  ...(site.logo?.url ? { logo: { '@type': 'ImageObject', url: mediaUrl(site.logo.url) } } : {}),
  ...(site.foundingYear ? { foundingDate: String(site.foundingYear) } : {}),
  ...(site.contactEmail ? { email: site.contactEmail } : {}),
  sameAs: (site.socials ?? []).map((s) => s.url),
  publishingPrinciples: absolute(site, '/politica-editorial/'),
  ethicsPolicy: absolute(site, '/politica-editorial/'),
  correctionsPolicy: absolute(site, '/politica-editorial/'),
  actionableFeedbackPolicy: absolute(site, '/sobre/'),
  inLanguage: 'pt-BR',
})

export const website = (site: SiteSettings) => ({
  '@type': 'WebSite',
  '@id': absolute(site, '/#site'),
  name: site.siteName,
  url: absolute(site, '/'),
  inLanguage: 'pt-BR',
  publisher: { '@id': absolute(site, '/#organizacao') },
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: absolute(site, '/busca/?q={search_term_string}') },
    'query-input': 'required name=search_term_string',
  },
})

export const person = (site: SiteSettings, a: Author) => ({
  '@type': 'Person',
  '@id': absolute(site, `${authorPath(a)}#pessoa`),
  name: a.name,
  url: absolute(site, authorPath(a)),
  ...(a.jobTitle ? { jobTitle: a.jobTitle } : {}),
  ...(a.bio ? { description: a.bio } : {}),
  ...(a.avatar?.url ? { image: mediaUrl(a.avatar.url) } : {}),
  sameAs: (a.links ?? []).map((l) => l.url),
  worksFor: { '@id': absolute(site, '/#organizacao') },
})

export const breadcrumbs = (site: SiteSettings, items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absolute(site, it.path) })),
})

export const article = (site: SiteSettings, post: Post, wordCount: number) => {
  const url = absolute(site, postPath(post))
  const img = post.heroImage
  const images = img
    ? [img.sizes?.og?.url, img.sizes?.wide?.url, img.url].filter(Boolean).map((u) => mediaUrl(u!))
    : [absolute(site, `/capas/${post.category.slug}/${post.slug}.png`)]
  return {
    '@type': post.evergreen ? 'Article' : 'NewsArticle',
    '@id': `${url}#artigo`,
    headline: post.title.slice(0, 110),
    description: post.dek,
    url,
    mainEntityOfPage: url,
    ...(images?.length ? { image: images } : {}),
    datePublished: post.publishedAt,
    dateModified: post.contentUpdatedAt ?? post.publishedAt,
    author: (post.authors ?? []).map((a) => ({ '@id': absolute(site, `${authorPath(a)}#pessoa`), name: a.name, url: absolute(site, authorPath(a)) })),
    publisher: { '@id': absolute(site, '/#organizacao') },
    isPartOf: { '@id': absolute(site, '/#site') },
    articleSection: post.category.name,
    keywords: (post.tags ?? []).map((t) => t.name).join(', '),
    inLanguage: 'pt-BR',
    wordCount,
    isAccessibleForFree: true,
    ...(post.sources?.length
      ? { citation: post.sources.map((s) => ({ '@type': 'CreativeWork', name: s.name, ...(s.url ? { url: s.url } : {}) })) }
      : {}),
    ...(post.isRumor ? { genre: 'Rumor' } : {}),
  }
}

export const faqPage = (post: Post) =>
  post.faq?.length
    ? {
        '@type': 'FAQPage',
        mainEntity: post.faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
      }
    : null

export const collectionPage = (site: SiteSettings, c: Category, posts: Post[]) => ({
  '@type': 'CollectionPage',
  name: c.name,
  description: c.description,
  url: absolute(site, categoryPath(c)),
  isPartOf: { '@id': absolute(site, '/#site') },
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: posts.slice(0, 20).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(site, postPath(p)) })),
  },
})

export const graph = (...nodes: (object | null | undefined)[]) =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) }).replace(/</g, '\\u003c')
