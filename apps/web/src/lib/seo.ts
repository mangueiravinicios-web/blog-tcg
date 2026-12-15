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
  logo: site.logo?.url
    ? { '@type': 'ImageObject', url: mediaUrl(site.logo.url), ...(site.logo.width ? { width: site.logo.width, height: site.logo.height } : {}) }
    : { '@type': 'ImageObject', url: absolute(site, '/icon-512.png'), width: 512, height: 512 },
  image: absolute(site, '/og-default.png'),
  ...(site.foundingYear ? { foundingDate: String(site.foundingYear) } : {}),
  ...(site.contactEmail ? { email: site.contactEmail } : {}),
  // Redes do painel (Configurações do site → Redes sociais); vazio enquanto não existirem
  sameAs: (site.socials ?? []).map((s) => s.url).filter(Boolean),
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
    ? [img.sizes?.og, img.sizes?.wide, { url: img.url, width: img.width, height: img.height }]
        .filter((v): v is { url: string; width?: number | null; height?: number | null } => Boolean(v?.url))
        .map((v) => ({ '@type': 'ImageObject', url: mediaUrl(v.url), ...(v.width ? { width: v.width, height: v.height } : {}), ...(img.alt ? { caption: img.alt } : {}) }))
    : [{ '@type': 'ImageObject', url: absolute(site, `/capas/${post.category.slug}/${post.slug}.png`), width: 1200, height: 630 }]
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
    author: (post.authors ?? []).map((a) => ({ '@type': 'Person', '@id': absolute(site, `${authorPath(a)}#pessoa`), name: a.name, url: absolute(site, authorPath(a)) })),
    publisher: { '@id': absolute(site, '/#organizacao') },
    isPartOf: { '@id': absolute(site, '/#site') },
    articleSection: post.category.name,
    keywords: (post.tags ?? []).map((t) => t.name).join(', '),
    inLanguage: 'pt-BR',
    // Sem isAccessibleForFree: o blog não tem paywall, e o Rich Results Test lê essa propriedade como "Conteúdo com paywall".
    // FAQPage continua (faqPage) mesmo sem rich result no Google desde 05/2026: ajuda Bing e assistentes de IA.
    wordCount,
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

/** Product + AggregateOffer a partir das caixas de preço do post (tabela de preços / onde comprar), em BRL. */
export const productFromPrices = (site: SiteSettings, post: Post) => {
  // Product só em post de UM produto com caixa "Onde comprar" de preços reais em BRL e data da pesquisa.
  // Fora: competitivo (tabela de várias cartas de decks), caixas sem data e pesquisas com mais de 90 dias.
  // Sem aggregateRating/review: só entram se um dia houver avaliações reais de leitores.
  if (post.category?.slug === 'competitivo') return null
  const blocks: any[] = []
  const walk = (n: any) => {
    if (n?.type === 'block' && n.fields?.blockType === 'priceTable') blocks.push(n.fields)
    for (const c of n?.children ?? []) walk(c)
  }
  walk(post.content?.root)
  const fresh = blocks.filter((b) => b.surveyDate && Date.now() - new Date(b.surveyDate).getTime() < 90 * 864e5)
  if (fresh.length !== 1) return null
  const offers = fresh[0].offers ?? []
  const prices = offers.filter((o: any) => typeof o.price === 'number' && o.price > 0 && o.availability !== 'esgotado').map((o: any) => o.price)
  if (!prices.length) return null
  const name = fresh[0].product || post.title
  const img = post.heroImage
  return {
    '@type': 'Product',
    '@id': `${absolute(site, postPath(post))}#produto`,
    name,
    ...(img?.url ? { image: mediaUrl(img.sizes?.og?.url ?? img.url) } : {}),
    description: post.dek,
    brand: { '@type': 'Brand', name: 'Pokémon TCG' },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'BRL',
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: prices.length,
      availability: 'https://schema.org/InStock',
    },
    subjectOf: { '@id': `${absolute(site, postPath(post))}#artigo` },
  }
}

export const tagCollection = (site: SiteSettings, tag: { name: string; slug: string; description?: string | null }, posts: Post[], description: string) => ({
  '@type': 'CollectionPage',
  name: tag.name,
  description,
  url: absolute(site, `/tag/${tag.slug}/`),
  isPartOf: { '@id': absolute(site, '/#site') },
  mainEntity: {
    '@type': 'ItemList',
    itemListElement: posts.slice(0, 20).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(site, postPath(p)), name: p.title })),
  },
})
