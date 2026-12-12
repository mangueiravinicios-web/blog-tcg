import sharp from 'sharp'

/**
 * Fotos de cartas para posts de meta e torneio, que não têm foto de produto.
 * As imagens vêm da Pokémon TCG API (pokemontcg.io), que serve as imagens oficiais das cartas.
 */

const API = 'https://api.pokemontcg.io/v2/cards'
/** Formatos de post que usam as cartas principais como fotos. */
export const CARD_FORMATS = ['meta', 'torneio']
/** Tipos de tag que nomeiam uma carta (o deck leva o nome da carta principal). */
export const CARD_TAG_KINDS = ['deck', 'pokemon']

export type CardImage = { name: string; data: Buffer; pageUrl: string }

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

/** Arte mais recente da carta, preferindo a versão comum (não as de arte especial). */
export const findCard = async (name: string): Promise<CardImage | null> => {
  const q = encodeURIComponent(`name:"${name.replace(/"/g, '')}" supertype:Pokémon`)
  const res = await get(`${API}?q=${q}&orderBy=-set.releaseDate&pageSize=20&select=id,name,rarity,images`)
  if (!res.ok) return null
  const { data } = (await res.json()) as { data?: any[] }
  if (!data?.length) return null
  const special = /special|hyper|illustration|secret|shiny/i
  const card = data.find((c) => c.images?.large && !special.test(c.rarity ?? '')) ?? data.find((c) => c.images?.large)
  if (!card) return null
  const img = await get(card.images.large)
  if (!img.ok) return null
  return { name: card.name, data: Buffer.from(await img.arrayBuffer()), pageUrl: `https://pokemontcg.io/card/${card.id}` }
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
