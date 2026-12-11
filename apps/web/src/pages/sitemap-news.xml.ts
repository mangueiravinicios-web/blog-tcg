import type { APIRoute } from 'astro'
import { getPosts, getSettings, postPath } from '../lib/cms'
import { escapeHtml } from '../lib/format'
import { absolute } from '../lib/seo'

/** Sitemap do Google Notícias: só posts das últimas 48h (regra do Google). */
export const GET: APIRoute = async () => {
  const [site, posts] = await Promise.all([getSettings(), getPosts()])
  const cutoff = Date.now() - 48 * 3600 * 1000
  const recent = posts.filter((p) => !p.evergreen && new Date(p.publishedAt).getTime() >= cutoff)
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${recent
  .map(
    (p) => `<url><loc>${absolute(site, postPath(p))}</loc><news:news><news:publication><news:name>${escapeHtml(site.siteName)}</news:name><news:language>pt</news:language></news:publication><news:publication_date>${p.publishedAt}</news:publication_date><news:title>${escapeHtml(p.title)}</news:title></news:news></url>`,
  )
  .join('\n')}
</urlset>`
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } })
}
