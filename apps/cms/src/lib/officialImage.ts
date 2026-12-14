import type { Payload, PayloadRequest } from 'payload'
import sharp from 'sharp'

/**
 * Busca automática da imagem de destaque.
 * Olha as páginas citadas no post (fontes, lojas) e pega a imagem de compartilhamento
 * (og:image / twitter:image / JSON-LD Product). Prefere sites oficiais; loja vem depois.
 * Nunca usa página de busca, logo ou imagem pequena.
 */

const OFFICIAL = [
  'pokemon.com',
  'tcg.pokemon.com',
  'press.pokemon.com',
  'pokemoncenter.com',
  'pokemon-card.com',
  'pokemon.co.jp',
  'copag.com.br',
]
const SKIP_PAGES = [/amazon\.[^/]+\/s\?/, /lista\.mercadolivre/, /google\./, /youtube\.com/, /limitlesstcg\.com/, /reddit\.com/, /x\.com|twitter\.com/]
const SKIP_IMAGES = /logo|favicon|placeholder|sprite|avatar|banner-padrao|default-og|og-default/i

const UA = 'Mozilla/5.0 (compatible; NocauteTCGBot/1.0; +https://nocautetcg.com.br)'

export type ImageCandidatePage = { url: string; name?: string }

const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
const isOfficial = (u: string) => OFFICIAL.some((d) => host(u) === d || host(u).endsWith(`.${d}`))

/** Páginas candidatas em ordem de preferência: oficiais, depois páginas de produto de lojas. */
export const rankPages = (pages: ImageCandidatePage[]) => {
  const seen = new Set<string>()
  const ok = pages.filter((p) => {
    if (!p?.url || !/^https?:\/\//.test(p.url) || SKIP_PAGES.some((r) => r.test(p.url))) return false
    // página inicial de loja não serve (a imagem é o logo); oficial pode ser página de coleção
    const path = new URL(p.url).pathname.replace(/\/$/, '')
    if (!isOfficial(p.url) && path.split('/').filter(Boolean).length === 0) return false
    if (seen.has(p.url)) return false
    seen.add(p.url)
    return true
  })
  return [...ok.filter((p) => isOfficial(p.url)), ...ok.filter((p) => !isOfficial(p.url))]
}

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")

/** Imagens declaradas pela página, na ordem: og:image, twitter:image, JSON-LD. */
export const imagesFromHtml = (html: string, base: string) => {
  const out: string[] = []
  const meta = /<meta\s+[^>]*>/gi
  for (const tag of html.match(meta) ?? []) {
    const key = tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase()
    const content = tag.match(/content=["']([^"']+)["']/i)?.[1]
    if (content && (key === 'og:image' || key === 'og:image:secure_url' || key === 'twitter:image')) out.push(decode(content))
  }
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o: any) => {
        if (!o || typeof o !== 'object') return
        if (Array.isArray(o)) return o.forEach(walk)
        if (/Product|NewsArticle|Article/.test(String(o['@type']))) {
          const img = o.image
          for (const i of Array.isArray(img) ? img : [img]) {
            const u = typeof i === 'string' ? i : i?.url
            if (u) out.push(u)
          }
        }
        Object.values(o).forEach(walk)
      }
      walk(JSON.parse(m[1]))
    } catch {
      /* JSON-LD quebrado: ignora */
    }
  }
  return [...new Set(out.map((u) => new URL(u, base).href))].filter((u) => !SKIP_IMAGES.test(u))
}

/** Fotos grandes do corpo da página (<img>), para quando só a imagem de compartilhamento não basta. */
export const bodyImagesFromHtml = (html: string, base: string) => {
  const out: string[] = []
  for (const tag of html.match(/<img\s[^>]*>/gi) ?? []) {
    const srcset = tag.match(/srcset=["']([^"']+)["']/i)?.[1]
    // no srcset, a última opção costuma ser a maior
    const fromSet = srcset?.split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean).pop()
    const src = fromSet || tag.match(/(?:data-src|src)=["']([^"']+)["']/i)?.[1]
    if (!src || src.startsWith('data:')) continue
    const w = Number(tag.match(/width=["']?(\d+)/i)?.[1] ?? 0)
    if (w && w < 400) continue
    try {
      out.push(new URL(decode(src), base).href)
    } catch {
      /* link quebrado */
    }
  }
  return [...new Set(out)].filter((u) => !SKIP_IMAGES.test(u) && !/\.(svg|gif)(\?|$)/i.test(u))
}

/** Impressão digital da foto (8x8 em tons de cinza): fotos iguais em sites diferentes dão quase o mesmo valor. */
export const imageHash = async (data: Buffer) => {
  const px = await sharp(data).resize(8, 8, { fit: 'fill' }).grayscale().raw().toBuffer()
  const avg = px.reduce((a, b) => a + b, 0) / px.length
  return Array.from(px, (v) => (v > avg ? '1' : '0')).join('')
}
const sameImage = (a: string, b: string) => {
  let d = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++
  return d <= 6
}

const get = async (url: string, timeoutMs = 12000) => {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    return await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8' }, signal: ctrl.signal, redirect: 'follow' })
  } finally {
    clearTimeout(t)
  }
}

/** Baixa e confere a imagem: formato aceito, pelo menos 600 px de largura, até 15 MB. */
const fetchImage = async (url: string) => {
  const res = await get(url)
  if (!res.ok) return null
  const type = (res.headers.get('content-type') ?? '').split(';')[0]
  if (!/^image\/(jpeg|png|webp|avif)$/.test(type)) return null
  const data = Buffer.from(await res.arrayBuffer())
  if (data.length > 15 * 1024 * 1024) return null
  const meta = await sharp(data).metadata().catch(() => null)
  if (!meta?.width || meta.width < 600 || !meta.height || meta.height < 300) return null
  return { data, type, width: meta.width, height: meta.height }
}

export type FoundImage = { data: Buffer; type: string; pageUrl: string; imageUrl: string; official: boolean; siteName: string; alt?: string }

/** Texto alternativo que a própria página dá para a imagem (alt do <img> ou og:image:alt). */
export const altFromHtml = (html: string, imageUrl: string) => {
  const file = imageUrl.split('?')[0].split('/').pop() ?? ''
  if (file) {
    for (const tag of html.match(/<img\s[^>]*>/gi) ?? []) {
      if (!tag.includes(file)) continue
      const alt = tag.match(/\balt=["']([^"']{6,200})["']/i)?.[1]
      if (alt) return decode(alt).trim()
    }
  }
  for (const tag of html.match(/<meta\s+[^>]*>/gi) ?? []) {
    const key = tag.match(/(?:property|name)=["']([^"']+)["']/i)?.[1]?.toLowerCase()
    const content = tag.match(/content=["']([^"']{6,200})["']/i)?.[1]
    if (content && (key === 'og:image:alt' || key === 'twitter:image:alt')) return decode(content).trim()
  }
  return undefined
}

export const findOfficialImage = async (pages: ImageCandidatePage[], log?: (m: string) => void): Promise<FoundImage | null> => {
  for (const page of rankPages(pages).slice(0, 6)) {
    try {
      const res = await get(page.url)
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) continue
      const html = (await res.text()).slice(0, 600_000)
      for (const imageUrl of imagesFromHtml(html, page.url).slice(0, 3)) {
        const img = await fetchImage(imageUrl)
        if (img) {
          return { ...img, pageUrl: page.url, imageUrl, official: isOfficial(page.url), siteName: page.name || host(page.url), alt: altFromHtml(html, imageUrl) }
        }
      }
    } catch (e) {
      log?.(`[imagem] ${page.url}: ${(e as Error).message}`)
    }
  }
  return null
}

/**
 * Até `max` fotos diferentes entre as páginas citadas (oficiais primeiro).
 * Pula fotos quase iguais às de `skipHashes` (a capa que o post já tem, por exemplo) e entre si.
 */
export const findImages = async (
  pages: ImageCandidatePage[],
  { max = 2, skipHashes = [] as string[], log }: { max?: number; skipHashes?: string[]; log?: (m: string) => void } = {},
): Promise<FoundImage[]> => {
  const found: FoundImage[] = []
  const hashes = [...skipHashes]
  const tried = new Set<string>()
  for (const page of rankPages(pages).slice(0, 8)) {
    if (found.length >= max) break
    try {
      const res = await get(page.url)
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) continue
      const html = (await res.text()).slice(0, 800_000)
      const urls = [...imagesFromHtml(html, page.url).slice(0, 3), ...bodyImagesFromHtml(html, page.url).slice(0, 6)]
      let perPage = 0
      for (const imageUrl of urls) {
        if (found.length >= max || perPage >= 2 || tried.has(imageUrl)) continue
        tried.add(imageUrl)
        const img = await fetchImage(imageUrl).catch(() => null)
        if (!img) continue
        const hash = await imageHash(img.data).catch(() => '')
        if (hash && hashes.some((h) => sameImage(h, hash))) continue
        if (hash) hashes.push(hash)
        found.push({ ...img, pageUrl: page.url, imageUrl, official: isOfficial(page.url), siteName: page.name || host(page.url), alt: altFromHtml(html, imageUrl) })
        perPage++
      }
    } catch (e) {
      log?.(`[imagem] ${page.url}: ${(e as Error).message}`)
    }
  }
  return found
}

/** Grava uma foto encontrada na Biblioteca de mídia, com crédito da fonte. Devolve o id. */
export const saveFoundImage = async (payload: Payload, req: PayloadRequest | undefined, found: FoundImage, alt: string) => {
  const ext = found.type.split('/')[1] === 'jpeg' ? 'jpg' : found.type.split('/')[1]
  const slug = alt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/-$/, '')
  const doc = await payload.create({
    collection: 'media',
    data: { alt, credit: `Divulgação/${found.siteName}`, creditUrl: found.pageUrl },
    file: { data: found.data, mimetype: found.type, name: `${slug}-${Date.now().toString(36)}.${ext}`, size: found.data.length },
    req,
    overrideAccess: true,
  })
  return doc.id
}

/** Busca e grava na Biblioteca de mídia com crédito da fonte. Devolve o id ou null. */
export const autoHeroImage = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  { title, pages }: { title: string; pages: ImageCandidatePage[] },
) => {
  const found = await findOfficialImage(pages, (m) => payload.logger.info(m))
  if (!found) return null
  const ext = found.type.split('/')[1] === 'jpeg' ? 'jpg' : found.type.split('/')[1]
  const slug = title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/-$/, '')
  const doc = await payload.create({
    collection: 'media',
    data: { alt: title, credit: `Divulgação/${found.siteName}`, creditUrl: found.pageUrl },
    file: { data: found.data, mimetype: found.type, name: `${slug}-${Date.now().toString(36)}.${ext}`, size: found.data.length },
    req,
    overrideAccess: true,
  })
  payload.logger.info(`[imagem] ${title}: ${found.official ? 'oficial' : 'loja'} — ${found.imageUrl}`)
  return doc.id
}

/** Páginas candidatas de um post: fontes + links das tabelas de preço e "onde comprar". */
export const pagesFromPost = (post: any): ImageCandidatePage[] => {
  const pages: ImageCandidatePage[] = []
  for (const s of post.sources ?? []) if (s?.url) pages.push({ url: s.url, name: s.name })
  const walk = (nodes: any[]) => {
    for (const n of nodes ?? []) {
      const f = n?.type === 'block' ? n.fields : null
      for (const row of [...(f?.rows ?? []), ...(f?.items ?? []), ...(f?.offers ?? [])]) {
        if (row?.url) pages.push({ url: row.url, name: row.store ?? row.name })
      }
      if (n?.children) walk(n.children)
    }
  }
  walk(post.content?.root?.children ?? [])
  return pages
}
