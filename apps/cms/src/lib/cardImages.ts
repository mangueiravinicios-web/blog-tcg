import sharp from 'sharp'

/**
 * Fotos de cartas para posts de meta e torneio, que não têm foto de produto.
 * As imagens vêm da Limitless (scans oficiais em alta, inclusive em português) e, na falta, da Pokémon TCG API.
 */

const API = 'https://api.pokemontcg.io/v2/cards'
/** Formatos de post que usam as cartas principais como fotos. */
export const CARD_FORMATS = ['meta', 'torneio']
/** Meta de fotos por post (capa + fotos no texto); cartas completam o que faltar. */
export const TARGET_IMAGES = 3
/** Tipos de tag que nomeiam uma carta (o deck leva o nome da carta principal). */
export const CARD_TAG_KINDS = ['deck', 'pokemon']

export type CardImage = { name: string; data: Buffer; pageUrl: string; label?: string; realName?: string; set?: string; num?: number | string }

/**
 * Nome da carta como a Limitless publica (página PT quando a imagem é a impressão brasileira, senão EN),
 * para alt e legenda. Nunca traduz por conta própria: sem nome confirmado, devolve undefined.
 */
const limitlessCardName = async (pageUrl: string) => {
  const res = await get(pageUrl, 8000).catch(() => null)
  if (!res?.ok) return undefined
  const title = (await res.text()).match(/<title>([^<]+)<\/title>/i)?.[1]?.trim()
  // "Mega Lucario ex - Mega Evolution (MEG) #77 – Limitless" → "Mega Lucario ex"
  const name = title?.split(/\s[-–|]\s/)[0]?.replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim()
  return name && name.length < 60 && !/limitless/i.test(name) ? name : undefined
}

const get = async (url: string, timeoutMs = 12000) => {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const headers: Record<string, string> = {}
    if (process.env.POKEMONTCG_API_KEY) headers['X-Api-Key'] = process.env.POKEMONTCG_API_KEY
    return await fetch(url, { headers, signal: ctrl.signal })
  } finally {
    clearTimeout(t)
  }
}

const LIMITLESS = 'https://limitlesstcg.com'
const CDN = 'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci'

/** Baixa a imagem da carta, de preferência a impressão brasileira (PT), senão a em inglês. */
const limitlessImage = async (set: string, num: number | string) => {
  // Número com letras (TG17, GG05) vai como está; só número ganha zeros à esquerda
  const n = /^\d+$/.test(String(num)) ? String(num).padStart(3, '0') : String(num).toUpperCase()
  for (const lang of ['PT', 'EN']) {
    const url = `${CDN}/${set}/${set}_${n}_R_${lang}_LG.png`
    const res = await get(url).catch(() => null)
    if (res?.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) {
      const data = Buffer.from(await res.arrayBuffer())
      if (data.length > 20_000) return { data, lang }
    }
  }
  return null
}

/**
 * Carta pelo nome (ex.: "Mega Lucario ex") ou pela referência "SET NÚMERO" (ex.: "MEG 77").
 * Fonte principal: Limitless (imagens oficiais em alta, inclusive as impressões em português);
 * reserva: Pokémon TCG API. `pick` escolhe qual das impressões encontradas (0 = mais recente).
 */
export const findCard = async (name: string, pick = 0): Promise<CardImage | null> => {
  // "MEG 77", "MEG #077", "ASR TG17" (Trainer Gallery), "CRZ GG05" (Galarian Gallery)
  const ref = name.trim().match(/^([A-Z0-9]{2,4})[\s#-]+((?:[A-Z]{1,2})?\d{1,3})$/i)
  let refs: { set: string; num: number | string }[] = []
  if (ref) refs = [{ set: ref[1].toUpperCase(), num: /^\d+$/.test(ref[2]) ? Number(ref[2]) : ref[2].toUpperCase() }]
  else {
    // "Mega Gengar ex 056/094" ou "Mega Gengar ex 56": busca pelo nome e prefere a carta com esse número
    const withNum = name.trim().match(/^(.+?)\s+#?(\d{1,3})(?:\/\d{1,3})?$/)
    const query = withNum ? withNum[1] : name
    const res = await get(`${LIMITLESS}/cards?q=${encodeURIComponent(query.replace(/"/g, ''))}`).catch(() => null)
    if (res?.ok) {
      const html = await res.text()
      const seen = new Set<string>()
      for (const m of html.matchAll(/\/cards\/([A-Z0-9]{2,4})\/((?:[A-Z]{1,2})?\d{1,3})["'?]/g)) {
        const k = `${m[1]}/${m[2]}`
        if (seen.has(k)) continue
        seen.add(k)
        refs.push({ set: m[1], num: /^\d+$/.test(m[2]) ? Number(m[2]) : m[2] })
      }
      // promos e energias por último
      refs.sort((a, b) => Number(/P$|E$/.test(a.set)) - Number(/P$|E$/.test(b.set)))
      if (withNum) {
        const n = Number(withNum[2])
        refs.sort((a, b) => Number(b.num === n) - Number(a.num === n))
      }
    }
  }
  for (const r of refs.slice(pick, pick + 4)) {
    const img = await limitlessImage(r.set, r.num)
    if (img) {
      const pageUrl = `${LIMITLESS}/cards/${img.lang === 'PT' ? 'pt/' : ''}${r.set}/${r.num}`
      const real = await limitlessCardName(pageUrl)
      return { name, data: img.data, pageUrl, label: real ? `${real} (${r.set} ${r.num})` : `${r.set} ${r.num}`, realName: real, set: r.set, num: r.num }
    }
  }
  return ref ? null : findCardPtcgio(name.trim().replace(/\s+#?\d{1,3}(?:\/\d{1,3})?$/, ''))
}

/** Reserva: arte mais recente pela Pokémon TCG API, preferindo a versão comum. */
const findCardPtcgio = async (name: string): Promise<CardImage | null> => {
  const q = encodeURIComponent(`name:"${name.replace(/"/g, '')}"`)
  const res = await get(`${API}?q=${q}&orderBy=-set.releaseDate&pageSize=20&select=id,name,rarity,images`).catch(() => null)
  if (!res?.ok) return null
  const { data } = (await res.json()) as { data?: any[] }
  if (!data?.length) return null
  const special = /special|hyper|illustration|secret|shiny/i
  const card = data.find((c) => c.images?.large && !special.test(c.rarity ?? '')) ?? data.find((c) => c.images?.large)
  if (!card) return null
  const img = await get(card.images.large)
  if (!img.ok) return null
  return { name: card.name, data: Buffer.from(await img.arrayBuffer()), pageUrl: `https://pokemontcg.io/card/${card.id}`, label: card.name }
}

/** Capa 1200×630 com até 3 cartas lado a lado, a principal no centro e um pouco maior. */
export const cardsBanner = async (cards: CardImage[]) => {
  const W = 1200
  const H = 630
  const picked = cards.slice(0, 3)
  const order = picked.length === 3 ? [picked[1], picked[0], picked[2]] : picked
  const big = 560
  const small = 500
  const layers: { input: Buffer; left: number; top: number }[] = []
  const widths: number[] = []
  const bufs: Buffer[] = []
  for (const c of order) {
    const h = c === picked[0] ? big : small
    const b = await sharp(c.data).resize({ height: h }).png().toBuffer()
    bufs.push(b)
    widths.push((await sharp(b).metadata()).width ?? Math.round(h * 0.716))
  }
  const gap = 24
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)
  let x = Math.round((W - total) / 2)
  for (let i = 0; i < bufs.length; i++) {
    const h = order[i] === picked[0] ? big : small
    layers.push({ input: bufs[i], left: x, top: Math.round((H - h) / 2) })
    x += widths[i] + gap
  }
  return sharp({ create: { width: W, height: H, channels: 3, background: { r: 18, g: 18, b: 22 } } })
    .composite(layers)
    .jpeg({ quality: 88 })
    .toBuffer()
}

/**
 * Alt e legenda da carta: nome (como a Limitless publica), coleção em português (blog.colecoes) e número.
 * Ex.: alt "Carta Mega Lucario ex, da coleção Megaevolução, nº 77"; legenda "Mega Lucario ex · Megaevolução, nº 77".
 * Sem nome PT da coleção na tabela, usa o código da coleção (nunca traduz por conta própria).
 */
export const cardText = (card: CardImage, colecoes: { code: string; name_pt: string | null }[], fallbackName: string) => {
  const name = card.realName || fallbackName
  const setPt = card.set ? colecoes.find((c) => c.code?.toUpperCase() === card.set)?.name_pt : undefined
  const where = card.set ? `${setPt ?? card.set}, nº ${card.num}` : ''
  return {
    alt: `Carta ${name}${where ? `, da coleção ${where}` : ''}`,
    caption: `${name}${where ? ` · ${where}` : ''}`,
  }
}

const POCKET_CDN = 'https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/pocket'
const POCKET_SITE = 'https://pocket.limitlesstcg.com/cards'

/** Página da carta do Pocket na Limitless (crédito e nome em inglês). */
export const pocketPageUrl = (set: string, num: string | number) => `${POCKET_SITE}/${set}/${Number(num)}`

/** Links da imagem da carta do Pocket na Limitless, do maior para o menor. */
export const pocketImageUrls = (set: string, num: string | number) => {
  const n = String(Number(num)).padStart(3, '0')
  return ['LG', 'SM'].map((size) => `${POCKET_CDN}/${set}/${set}_${n}_EN_${size}.webp`)
}

/** Nome da carta do Pocket como a Limitless publica (inglês). Sem nome confirmado, undefined. */
export const pocketCardName = (set: string, num: string | number) => limitlessCardName(pocketPageUrl(set, num))
