import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'
import type { AstroIntegration } from 'astro'
import { promises as fs } from 'fs'
import { fileURLToPath } from 'url'
import { TAG_MIN_POSTS } from './src/lib/seo'
import { getAffiliateLinks, getPosts, getRedirects, getSettings, mediaUrl, postPath } from './src/lib/cms'

const settings = await getSettings().catch(() => null)
const SITE = process.env.SITE_URL ?? settings?.siteUrl ?? 'http://localhost:4321'

// Datas de modificação reais no sitemap
// Datas reais: post = última atualização; home, editoria, tag e autor = post mais recente delas
const lastmod = new Map<string, string>()
const images = new Map<string, { url: string; caption?: string }[]>()
const tagCount = new Map<string, number>()
const newest = (url: string, iso: string) => { if (!lastmod.has(url) || lastmod.get(url)! < iso) lastmod.set(url, iso) }
for (const p of await getPosts().catch(() => [])) {
  const url = new URL(postPath(p), SITE).toString()
  const when = p.contentUpdatedAt && p.contentUpdatedAt > p.publishedAt ? p.contentUpdatedAt : p.publishedAt
  lastmod.set(url, when)
  newest(new URL('/', SITE).toString(), when)
  newest(new URL(`/${p.category.slug}/`, SITE).toString(), when)
  for (const a of p.authors ?? []) newest(new URL(`/autor/${a.slug}/`, SITE).toString(), when)
  for (const t of p.tags ?? []) {
    tagCount.set(t.slug, (tagCount.get(t.slug) ?? 0) + 1)
    newest(new URL(`/tag/${t.slug}/`, SITE).toString(), when)
  }
  const img = p.heroImage
  const src = img?.sizes?.og?.url ?? img?.url
  if (src) images.set(url, [{ url: mediaUrl(src)!, ...(img?.alt ? { caption: img.alt } : {}) }])
}
// Tags finas (menos de TAG_MIN_POSTS posts) ficam fora do sitemap e com noindex

const inSitemap = (page: string) => {
  const path = new URL(page).pathname
  if (/^\/(busca|404|ir)\//.test(path)) return false
  if (/\/pagina\/\d+\/$/.test(path)) return false
  const tag = path.match(/^\/tag\/([^/]+)\/$/)
  if (tag) return (tagCount.get(decodeURIComponent(tag[1])) ?? 0) >= TAG_MIN_POSTS
  return true
}

/** Gera _redirects (links de afiliado /ir/* e redirecionamentos do painel) e _headers para a Netlify. */
const netlifyFiles = (): AstroIntegration => ({
  name: 'netlify-files',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const out = fileURLToPath(dir)
      const [links, redirects] = await Promise.all([getAffiliateLinks(), getRedirects()])
      const posts = await getPosts()
      const lines = [
        '# Gerado no build — não edite à mão',
        '/sitemap.xml  /sitemap-index.xml  301',
        ...links.map((l) => `/ir/${l.slug}  ${l.url}  302`),
        ...redirects
          .map((r) => {
            let to = r.to?.url
            const ref = r.to?.reference
            if (r.to?.type === 'reference' && ref?.relationTo === 'posts') {
              const p = posts.find((x) => x.id === (typeof ref.value === 'object' ? ref.value.id : ref.value))
              to = p ? postPath(p) : undefined
            } else if (r.to?.type === 'reference' && ref?.relationTo === 'pages' && typeof ref.value === 'object') {
              to = `/${ref.value.slug}/`
            }
            return to ? `${r.from}  ${to}  301` : null
          })
          .filter(Boolean),
      ]
      await fs.writeFile(`${out}_redirects`, lines.join('\n') + '\n')
      // CSP compatível com GA4 (gtag), fotos do Supabase, Netlify Image CDN, busca Pagefind (wasm) e vídeos do YouTube
      const csp = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://www.googletagmanager.com",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob: https://uhoxhyynskjvdsykvful.supabase.co https://painel.nocautetcg.com.br https://http2.mlstatic.com https://i.ytimg.com https://*.google-analytics.com https://*.googletagmanager.com",
        "font-src 'self'",
        "worker-src 'self' blob:",
        "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
        "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
        'upgrade-insecure-requests',
      ].join('; ')
      const immutable = 'Cache-Control: public, max-age=31536000, immutable'
      const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: interest-cohort=()
  X-Frame-Options: DENY
  Content-Security-Policy: ${csp}
/_astro/*
  ${immutable}
/fonts/*
  ${immutable}
/favicon.svg
  ${immutable}
/og-default.png
  ${immutable}
/icon-192.png
  ${immutable}
/icon-512.png
  ${immutable}
/apple-touch-icon.png
  ${immutable}
/_pagefind/*
  Cache-Control: public, max-age=3600
/ir/*
  X-Robots-Tag: noindex, nofollow
/*.md
  Content-Type: text/markdown; charset=utf-8
  X-Robots-Tag: noindex
`
      await fs.writeFile(`${out}_headers`, headers)
      logger.info(`_redirects: ${links.length} links de afiliado, ${redirects.length} redirecionamentos`)
    },
  },
})

export default defineConfig({
  site: SITE,
  trailingSlash: 'always',
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'always' },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  integrations: [
    sitemap({
      filter: inSitemap,
      serialize: (item) => {
        const lm = lastmod.get(item.url)
        const img = images.get(item.url)
        // <image:image> dos posts (o pacote sitemap aceita "img" mesmo fora do tipo do Astro)
        return { ...item, ...(lm ? { lastmod: lm } : {}), ...(img ? { img } : {}) } as typeof item
      },
    }),
    netlifyFiles(),
  ],
})
