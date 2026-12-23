import type { Payload } from 'payload'
import { cardText } from './cardImages'
import { loadColecoes } from './colecoes'
import sharp from 'sharp'
import { CARD_FORMATS, CARD_TAG_KINDS, cardsBanner, findCard, type CardImage } from './cardImages'
import { findImages, imageHash, pagesFromPost, rankPages, saveFoundImage } from './officialImage'

/** Quantas fotos todo post deve ter (capa + fotos no texto). */
/** Meta de fotos por post (capa + fotos no texto). Fotos de produto primeiro; cartas completam. */
export const MIN_IMAGES = 3
/** Quantas fotos tiradas das páginas citadas, no máximo (o resto fica para as cartas). */
const MAX_PAGE_PHOTOS = 2

const id = (v: any) => (v && typeof v === 'object' ? v.id : v)

/** Ids das fotos que já estão no corpo do post. */
const bodyImageIds = (content: any): (string | number)[] => {
  const out: (string | number)[] = []
  const walk = (nodes: any[]) => {
    for (const n of nodes ?? []) {
      if (n?.type === 'upload' && n.relationTo === 'media' && n.value) out.push(id(n.value))
      if (n?.children) walk(n.children)
    }
  }
  walk(content?.root?.children ?? [])
  return out
}

const uploadNode = (mediaId: string | number) => ({
  type: 'upload',
  version: 3,
  format: '',
  id: Math.random().toString(16).slice(2, 14) + Date.now().toString(16),
  fields: null,
  relationTo: 'media',
  value: mediaId,
})

/** Põe as fotos novas no texto: depois do 2º parágrafo (ou no fim, se o texto for curto). */
const withBodyImages = (content: any, mediaIds: (string | number)[]) => {
  const children: any[] = [...(content?.root?.children ?? [])]
  let paragraphs = 0
  let at = children.length
  for (let i = 0; i < children.length; i++) {
    if (children[i]?.type === 'paragraph' && ++paragraphs === 2) {
      at = i + 1
      break
    }
  }
  children.splice(at, 0, ...mediaIds.map(uploadNode))
  return { ...content, root: { ...(content?.root ?? {}), children } }
}

/** Impressões digitais das fotos que o post já tem, para não repetir a mesma foto vinda de outro site. */
const hashesOf = async (payload: Payload, mediaIds: (string | number)[]) => {
  const out: string[] = []
  const base = (process.env.CMS_PUBLIC_URL ?? process.env.URL ?? '').replace(/\/$/, '')
  for (const mid of mediaIds) {
    try {
      const m: any = await payload.findByID({ collection: 'media', id: mid, depth: 0, overrideAccess: true })
      const url = m?.url?.startsWith('/') ? `${base}${m.url}` : m?.url
      if (!url) continue
      const res = await fetch(url)
      if (res.ok) out.push(await imageHash(Buffer.from(await res.arrayBuffer())))
    } catch {
      /* sem a foto antiga, a comparação só fica menos rígida */
    }
  }
  return out
}

/** Nomes das cartas principais do post: tags de deck/Pokémon, na ordem do post (a primeira é a principal). */
const cardNames = async (payload: Payload, post: any) => {
  const ids = (post.tags ?? []).map(id).filter(Boolean)
  if (!ids.length) return []
  const { docs } = await payload.find({ collection: 'tags', where: { id: { in: ids } }, depth: 0, limit: 20, overrideAccess: true })
  const byId = new Map(docs.map((t: any) => [String(t.id), t]))
  return ids
    .map((i: any) => byId.get(String(i)))
    .filter((t: any) => t && CARD_TAG_KINDS.includes(t.kind))
    .map((t: any) => String(t.name))
}

const saveBuffer = async (payload: Payload, data: Buffer, alt: string, credit: string, creditUrl: string, name: string, mimetype = 'image/jpeg') => {
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const doc = await payload.create({
    collection: 'media',
    data: { alt, credit, creditUrl },
    file: { data, mimetype, name: `${slug}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${mimetype === 'image/webp' ? 'webp' : 'jpg'}`, size: data.length },
    overrideAccess: true,
  })
  return doc.id
}

/** Post do Pokémon TCG Pocket: título, tags ou legendas falam do Pocket. Nunca recebe carta física. */
const isPocket = async (payload: Payload, post: any) => {
  if (/pocket/i.test(post.title ?? '') || /TCG Pocket|pocket\.limitlesstcg/i.test(JSON.stringify(post.content ?? {}))) return true
  const ids = (post.tags ?? []).map(id).filter(Boolean)
  if (!ids.length) return false
  const { docs } = await payload.find({ collection: 'tags', where: { id: { in: ids } }, depth: 0, limit: 20, overrideAccess: true })
  return docs.some((t: any) => /pocket/i.test(String(t.name ?? '')))
}

/**
 * Meta e torneio: as fotos são as cartas principais.
 * Capa = até 3 cartas lado a lado; no texto = a carta principal sozinha.
 */
const cardPhotos = async (payload: Payload, post: any, need: number, hasHero: boolean) => {
  const names = (await cardNames(payload, post)).slice(0, 3)
  if (!names.length) return []
  const cards: CardImage[] = []
  for (const n of names) {
    const c = await findCard(n).catch(() => null)
    if (c) cards.push(c)
  }
  if (!cards.length) return []
  const credit = 'Divulgação/The Pokémon Company'
  const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const ids: (string | number)[] = []
  if (!hasHero) {
    const banner = await cardsBanner(cards)
    ids.push(await saveBuffer(payload, banner, `Cartas ${cards.map((c) => c.realName || c.name).join(', ')}`, credit, cards[0].pageUrl, `cartas-${slug(cards[0].name)}`))
  }
  if (ids.length < need) {
    const main = await sharp(cards[0].data).jpeg({ quality: 90 }).toBuffer()
    const text = cardText(cards[0], await loadColecoes(payload), cards[0].name)
    ids.push(await saveBuffer(payload, main, text.alt, credit, cards[0].pageUrl, `carta-${slug(cards[0].name)}`))
  }
  return ids
}

/**
 * Posts na fila (revisão, aprovado ou agendado) com menos de MIN_IMAGES fotos:
 * procura fotos diferentes nas páginas citadas (oficiais primeiro, depois as outras).
 * A primeira vira capa se faltar capa; as outras entram no texto, com crédito da fonte.
 * Cobre também falhas passageiras (site fora do ar, erro ao gravar o arquivo).
 * Post sem página útil é pulado: sem capa, ele usa a capa automática do site.
 */
/** Tira das notas do revisor o aviso de "sem imagem" quando a foto já entrou. */
export const clearImageWarning = (notes?: string | null) =>
  (notes ?? '')
    .split(/\n{2,}/)
    .filter((b) => !/^⚠\s*Sem imagem de destaque/i.test(b.trim()))
    .join('\n\n')
    .trim() || null

/**
 * Fotos que faltam para o post chegar a MIN_IMAGES. Devolve só os campos a mudar
 * (heroImage, content, agentNotes) ou null se não precisou ou não achou nada.
 * Meta/torneio sem foto: cartas principais. Os outros: fotos diferentes nas páginas citadas.
 */
export const photoPatch = async (payload: Payload, post: any): Promise<Record<string, unknown> | null> => {
  const hero = id(post.heroImage)
  const existing = [...(hero ? [hero] : []), ...bodyImageIds(post.content)]
  if (existing.length >= MIN_IMAGES) return null
  const ids: (string | number)[] = []
  const need = () => MIN_IMAGES - existing.length - ids.length
  const warn = (msg: string) => (err: unknown) => {
    payload.logger.warn({ err, msg: `[imagem] ${msg}: ${post.title}` })
    return [] as (string | number)[]
  }
  // Pocket: as cartas da busca automática são do TCG físico, então não entram
  const pocket = await isPocket(payload, post)
  // 1) Meta/torneio sem foto: capa com as cartas principais + a principal no texto
  if (!pocket && CARD_FORMATS.includes(post.format) && existing.length === 0) ids.push(...(await cardPhotos(payload, post, 2, false).catch(warn('cartas falharam'))))
  // 2) Fotos do produto nas páginas citadas (oficiais primeiro), sem repetir a mesma foto
  if (need() > 0 && !CARD_FORMATS.includes(post.format)) {
    const pages = pagesFromPost(post)
    const slots = Math.min(need(), Math.max(0, MAX_PAGE_PHOTOS - existing.length))
    if (slots > 0 && rankPages(pages).length) {
      const skipHashes = await hashesOf(payload, existing)
      const found = await findImages(pages, { max: slots, skipHashes, log: (m) => payload.logger.info(m) }).catch(() => [])
      // Alt: o que a página de origem diz da foto; sem isso, uma descrição que não repete o título do post
      found.forEach((f, i) => (f.alt ||= `Foto de divulgação ${i + 1} (${f.siteName}) sobre ${post.title}`))
      for (const f of found) ids.push(await saveFoundImage(payload, undefined, f, f.alt!))
    }
  }
  // 3) Cartas citadas no post (tags de Pokémon/deck e nomes "… ex" do título) completam o que faltar
  if (need() > 0 && !pocket) ids.push(...(await singleCards(payload, post, need()).catch(warn('cartas avulsas falharam'))))
  if (!ids.length) return null
  const patch: Record<string, unknown> = {}
  const forBody = [...ids]
  if (!hero) patch.heroImage = forBody.shift()
  if (forBody.length) patch.content = withBodyImages(post.content, forBody)
  patch.agentNotes = clearImageWarning(post.agentNotes)
  return patch
}

/** Nomes "… ex" no título (ex.: "Mega Lucario Z ex"). */
const titleCards = (title: string) =>
  [...(title ?? '').matchAll(/\b((?:Mega )?[A-Z][a-zà-ú'’]+(?: [A-Z])?(?: [A-Z][a-zà-ú]+)? ex)\b/g)].map((m) => m[1])

/** Uma imagem por carta citada (sem repetir carta já usada nas notas de mídia do post). */
const singleCards = async (payload: Payload, post: any, n: number) => {
  const names = [...new Set([...(await cardNames(payload, post)), ...titleCards(post.title)])]
  const out: (string | number)[] = []
  const used = JSON.stringify(post.content ?? {})
  for (const name of names) {
    if (out.length >= n) break
    const card = await findCard(name).catch(() => null)
    if (!card || used.includes(card.pageUrl)) continue
    out.push(
      await saveBuffer(payload, await sharp(card.data).webp({ quality: 90 }).toBuffer(), cardText(card, await loadColecoes(payload), name).alt, 'Divulgação/The Pokémon Company', card.pageUrl, `carta-${name}`, 'image/webp'),
    )
  }
  return out
}

export const photoPatchWithin = async (payload: Payload, post: any, ms: number) =>
  Promise.race([
    photoPatch(payload, post).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), ms)),
  ])

/**
 * Rotina de 30 min: posts da fila (revisão, aprovado ou agendado) com menos de MIN_IMAGES fotos.
 * Cobre também falhas passageiras (site fora do ar, erro ao gravar o arquivo).
 * Post sem página útil é pulado: sem capa, ele usa a capa automática do site.
 */
export const retryMissingCovers = async (payload: Payload, limit = 5) => {
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()
  const queue = await payload.find({
    collection: 'posts',
    draft: true,
    depth: 0,
    limit: 50,
    pagination: false,
    overrideAccess: true,
    sort: '-updatedAt',
    where: {
      and: [{ editorialStatus: { in: ['revisao', 'aprovado', 'agendado', 'publicado'] } }, { updatedAt: { greater_than: since } }],
    },
  })
  const fixed: string[] = []
  let tried = 0
  for (const post of queue.docs as any[]) {
    if (tried >= limit) break
    const hero = id(post.heroImage)
    // Aviso velho de "sem imagem" num post que já tem capa: só limpa
    if (hero && /⚠\s*Sem imagem de destaque/i.test(post.agentNotes ?? '') && [hero, ...bodyImageIds(post.content)].length >= MIN_IMAGES) {
      await payload.update({ collection: 'posts', id: post.id, draft: true, depth: 0, overrideAccess: true, context: { skipTelegram: true }, data: { agentNotes: clearImageWarning(post.agentNotes) } as any })
      continue
    }
    if ([...(hero ? [hero] : []), ...bodyImageIds(post.content)].length >= MIN_IMAGES) continue
    tried++
    try {
      const patch = await photoPatch(payload, post)
      if (!patch) continue
      // Publicado: a foto nova entra direto no ar (e o site é reconstruído pelo gancho de publicação)
      const live = post._status === 'published'
      await payload.update({
        collection: 'posts',
        id: post.id,
        draft: !live,
        depth: 0,
        overrideAccess: true,
        context: { skipTelegram: true, internalPublish: live, skipPhotos: true },
        data: (live ? { ...patch, _status: 'published' } : patch) as any,
      })
      fixed.push(post.title)
    } catch (err) {
      payload.logger.warn({ err, msg: `[imagem] nova tentativa falhou: ${post.title}` })
    }
  }
  if (fixed.length) payload.logger.info(`[imagem] fotos adicionadas: ${fixed.join(' | ')}`)
  return { tried, fixed }
}
