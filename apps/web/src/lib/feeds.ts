import rss from '@astrojs/rss'
import { getLookups, getSettings, mediaUrl, postPath } from './cms'
import { escapeHtml } from './format'
import { figure, renderRichText } from './richtext'
import { absolute } from './seo'
import type { Post } from './types'

/** RSS com conteúdo completo (bom para leitores e para agregadores/IA). */
export const buildFeed = async (posts: Post[], title: string, description: string, selfPath: string) => {
  const [site, lk] = await Promise.all([getSettings(), getLookups()])
  return rss({
    title,
    description,
    site: site.siteUrl,
    trailingSlash: true,
    xmlns: { atom: 'http://www.w3.org/2005/Atom', media: 'http://search.yahoo.com/mrss/' },
    customData: `<language>pt-BR</language><atom:link href="${absolute(site, selfPath)}" rel="self" type="application/rss+xml"/>`,
    items: posts.slice(0, 50).map((p) => {
      const body = renderRichText(p.content, lk).html
      const hero = p.heroImage ? figure(p.heroImage) : ''
      const img = mediaUrl(p.heroImage?.sizes?.card?.url ?? p.heroImage?.url)
      return {
        title: (p.isRumor ? '[Rumor] ' : '') + p.title,
        link: postPath(p),
        pubDate: new Date(p.publishedAt),
        description: p.dek,
        categories: [p.category.name, ...(p.tags ?? []).map((t) => t.name)],
        author: p.authors?.map((a) => a.name).join(', ') || undefined,
        content: `${hero}<p><strong>${escapeHtml(p.dek)}</strong></p>${body}`,
        customData: img ? `<media:content url="${escapeHtml(img)}" medium="image"/>` : undefined,
      }
    }),
  })
}
