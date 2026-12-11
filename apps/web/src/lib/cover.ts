import satori from 'satori'
import { Resvg } from '@resvg/resvg-js'
import { readFileSync } from 'fs'
import { createRequire } from 'module'
import type { Post, SiteSettings } from './types'
import { mediaUrl } from './cms'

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
const img = (src: string, style: Record<string, unknown>) => ({ type: 'img', props: { src, style } })

/** Baixa a imagem de destaque (versão og em JPEG) como data URL para o satori. */
const heroDataUrl = async (post: Pick<Post, 'heroImage'>) => {
  const url = mediaUrl(post.heroImage?.sizes?.og?.url ?? post.heroImage?.url)
  if (!url || /\.webp($|\?)/i.test(url)) return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const type = res.headers.get('content-type') ?? 'image/jpeg'
    if (!/jpe?g|png/.test(type)) return null
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString('base64')}`
  } catch {
    return null
  }
}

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

/**
 * Capa vertical 1080×1350 (4:5) para o Instagram: foto de destaque em cima quando houver,
 * editoria, título grande e a marca. Gerada no build em /social/<editoria>/<slug>.png.
 */
export const coverVerticalPng = async (post: Pick<Post, 'title' | 'isRumor' | 'category' | 'heroImage' | 'dek'>, site: SiteSettings) => {
  const accent = site.accentColor ?? '#d93d25'
  const hero = await heroDataUrl(post)
  const len = post.title.length
  const size = hero ? (len > 90 ? 62 : len > 60 ? 72 : 84) : len > 90 ? 72 : len > 60 ? 84 : 96
  const tree = h(
    'div',
    { width: 1080, height: 1350, display: 'flex', flexDirection: 'column', background: '#121212', color: '#f2f2f0', fontFamily: 'Inter' },
    [
      ...(hero ? [img(hero, { width: 1080, height: 567, objectFit: 'cover' })] : []),
      h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flexGrow: 1, padding: hero ? '56px 72px 60px' : '72px 72px 64px' }, [
        h('div', { display: 'flex', gap: 16, alignItems: 'center' }, [
          h('div', { fontSize: 30, fontWeight: 800, color: accent, textTransform: 'uppercase', letterSpacing: 2 }, post.category.name),
          ...(post.isRumor ? [h('div', { fontSize: 24, color: '#a2a19d', border: '2px solid #3a3a38', borderRadius: 999, padding: '4px 18px' }, 'Rumor')] : []),
        ]),
        h('div', { display: 'flex', flexDirection: 'column', gap: 34 }, [
          h('div', { fontSize: size, fontWeight: 800, lineHeight: 1.06, letterSpacing: -2 }, post.title),
          ...(!hero && post.dek
            ? [
                h('div', { height: 8, width: 140, background: accent, borderRadius: 4 }),
                h('div', { fontSize: 36, lineHeight: 1.38, color: '#b9b8b3' }, post.dek.length > 170 ? `${post.dek.slice(0, 167).replace(/\s+\S*$/, '')}…` : post.dek),
              ]
            : []),
        ]),
        h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
          h('div', { display: 'flex', alignItems: 'center', gap: 16 }, [
            h('div', { width: 24, height: 24, borderRadius: 6, background: accent }),
            h('div', { fontSize: 34, fontWeight: 800, letterSpacing: -1 }, site.siteName),
          ]),
          h('div', { fontSize: 26, color: '#a2a19d' }, 'Link na bio'),
        ]),
      ]),
    ],
  )
  const svg = await satori(tree as any, { width: 1080, height: 1350, fonts: FONTS })
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1080 } }).render().asPng()
}

export const coverVerticalPath = (p: Pick<Post, 'slug' | 'category'>) => `/social/${p.category.slug}/${p.slug}.png`
