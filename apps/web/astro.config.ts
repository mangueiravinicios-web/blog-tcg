import sitemap from '@astrojs/sitemap'
import { defineConfig } from 'astro/config'
import type { AstroIntegration } from 'astro'
import { promises as fs } from 'fs'
import { fileURLToPath } from 'url'
import { getAffiliateLinks, getPosts, getRedirects, getSettings, postPath } from './src/lib/cms'

const settings = await getSettings().catch(() => null)
const SITE = process.env.SITE_URL ?? settings?.siteUrl ?? 'http://localhost:4321'

// Datas de modificação reais no sitemap
const lastmod = new Map<string, string>()
for (const p of await getPosts().catch(() => [])) {
  lastmod.set(new URL(postPath(p), SITE).toString(), p.contentUpdatedAt ?? p.publishedAt)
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
      const headers = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: interest-cohort=()
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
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
      filter: (page) => !/\/(busca|404|ir)\//.test(page),
      serialize: (item) => {
        const lm = lastmod.get(item.url)
        return lm ? { ...item, lastmod: lm } : item
      },
    }),
    netlifyFiles(),
  ],
})
