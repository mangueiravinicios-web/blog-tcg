import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { readFileSync } from 'fs'
import { createRequire } from 'module'
import type { Post, SiteSettings } from './types'

/**
 * Capa automática 1200×630 para posts sem imagem: marca, editoria e título.
 * Usada nos cards, no Open Graph (WhatsApp, X) e nos dados estruturados.
 */
const require = createRequire(import.meta.url)
const font = (w: number) => readFileSync(require.resolve(`@fontsource/inter/files/inter-latin-${w}-normal.woff`))
const FONTS = [
  { name: 'Inter', data: font(400), weight: 400 as const, style: 'normal' as const },
  { name: 'Inter', data: font(800), weight: 800 as const, style: 'normal' as const },
]

const h = (type: string, style: Record<string, unknown>, children?: unknown) => ({ type, props: { style, children } })

export const coverPng = async (post: Pick<Post, 'title' | 'isRumor' | 'category'>, site: SiteSettings) => {
  const accent = site.accentColor ?? '#d93d25'
  const size = post.title.length > 90 ? 58 : post.title.length > 60 ? 66 : 76
  const tree = h(
    'div',
    { width: 1200, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px', background: '#121212', color: '#f2f2f0', fontFamily: 'Inter' },
    [
      h('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
        h('div', { width: 22, height: 22, borderRadius: 5, background: accent }),
        h('div', { fontSize: 30, fontWeight: 800, letterSpacing: -1 }, site.siteName),
      ]),
      h('div', { display: 'flex', flexDirection: 'column', gap: 22 }, [
        h('div', { display: 'flex', gap: 16, alignItems: 'center' }, [
          h('div', { fontSize: 26, fontWeight: 800, color: accent, textTransform: 'uppercase', letterSpacing: 2 }, post.category.name),
          ...(post.isRumor ? [h('div', { fontSize: 22, color: '#a2a19d', border: '2px solid #3a3a38', borderRadius: 999, padding: '4px 16px' }, 'Rumor')] : []),
        ]),
        h('div', { fontSize: size, fontWeight: 800, lineHeight: 1.08, letterSpacing: -2, maxWidth: 1050 }, post.title),
      ]),
      h('div', { height: 8, width: 160, background: accent, borderRadius: 4 }),
    ],
  )
  const svg = await satori(tree as any, { width: 1200, height: 630, fonts: FONTS })
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng()
}

export const coverPath = (p: Pick<Post, 'slug' | 'category'>) => `/capas/${p.category.slug}/${p.slug}.png`
