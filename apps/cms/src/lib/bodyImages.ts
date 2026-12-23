import type { Payload, PayloadRequest } from 'payload'
import { cardText, findCard, pocketCardName, pocketImageUrls, pocketPageUrl } from './cardImages'
import { cachePrefix, captionFromAlt, pocketText, refLabel, type ImageRef } from './imageTokens'

/**
 * Imagens do corpo do post (linhas [[carta]], [[carta-pocket]], [[imagem]] e ![](…)):
 * baixa todas de uma vez (algumas em paralelo), grava na Biblioteca de mídia e devolve o nó de cada uma.
 * Imagem já baixada antes (mesma carta ou mesmo link) é reaproveitada, sem duplicar na biblioteca.
 * Com prazo (deadline): o que não deu tempo fica para a próxima rodada da caixa, e o que já baixou não baixa de novo.
 */

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const IMAGE_MAX = 5 * 1024 * 1024
/** Limite de imagens no corpo de um post. */
export const MAX_BODY_IMAGES = 150
const PARALLEL = 6
const UA = 'Mozilla/5.0 (compatible; NocauteTCGBot/1.0; +https://nocautetcg.com.br)'
const CREDIT = 'Divulgação/The Pokémon Company'

import type { ResolvedImage } from './placeImages'
export type { ResolvedImage }
export type BodyImagesResult = {
  images: Record<string, ResolvedImage>
  misses: { token: string; label: string; error: string }[]
  /** Marcadores que ficaram sem tentar porque o prazo acabou */
  pending: string[]
}

export const download = async (url: string) => {
  if (!/^https?:\/\//i.test(url)) throw new Error('o link precisa começar com http:// ou https://')
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'image/*' }, redirect: 'follow', signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  if (!IMAGE_TYPES.includes(type)) throw new Error(`não é JPG, PNG ou WebP (${type || 'tipo desconhecido'})`)
  if (Number(res.headers.get('content-length') ?? 0) > IMAGE_MAX) throw new Error('imagem maior que 5 MB')
  const data = Buffer.from(await res.arrayBuffer())
  if (data.length > IMAGE_MAX) throw new Error('imagem maior que 5 MB')
  if (data.length < 1000) throw new Error('arquivo vazio ou quebrado')
  return { data, mimetype: type }
}

const extOf = (mimetype: string) => (mimetype === 'image/jpeg' ? 'jpg' : mimetype.split('/')[1])

/** Mídia já gravada com este prefixo de arquivo (mesma imagem baixada antes). */
export const findCached = async (payload: Payload, prefix: string) => {
  const { docs } = await payload.find({ collection: 'media', where: { filename: { like: prefix } }, limit: 5, depth: 0, overrideAccess: true, sort: 'createdAt' })
  return (docs as any[]).find((d) => String(d.filename ?? '').startsWith(prefix)) ?? null
}

export const createMedia = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  prefix: string,
  file: { data: Buffer; mimetype: string },
  meta: { alt: string; credit?: string; creditUrl?: string },
) => {
  const doc = await payload.create({
    collection: 'media',
    data: { alt: meta.alt.slice(0, 300), credit: meta.credit, creditUrl: meta.creditUrl } as any,
    file: { data: file.data, mimetype: file.mimetype, name: `${prefix}.${extOf(file.mimetype)}`, size: file.data.length },
    overrideAccess: true,
    // Fora da transação do post (sem req): se uma imagem falhar, só ela fica de fora e o post grava mesmo assim
  })
  return doc.id
}

/** Baixa e grava uma imagem (ou reaproveita a já gravada). */
export const resolveImage = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  ref: ImageRef,
  colecoes: { code: string; name_pt: string | null }[],
): Promise<ResolvedImage> => {
  const prefix = cachePrefix(ref)
  const cached = await findCached(payload, prefix)
  if (ref.kind === 'url') {
    const caption = ref.caption
    if (cached) return { mediaId: cached.id, caption }
    const file = await download(ref.url)
    const mediaId = await createMedia(payload, req, prefix, file, { alt: ref.caption || 'Imagem do post', credit: ref.credit, creditUrl: ref.creditUrl })
    return { mediaId, caption }
  }
  if (cached) return { mediaId: cached.id, caption: captionFromAlt(String(cached.alt ?? '')) }

  if (ref.kind === 'pocket') {
    // Link próprio (coleção que a Limitless ainda não tem) ou a imagem da Limitless
    const urls = ref.url ? [ref.url] : pocketImageUrls(ref.set, ref.num)
    let file: { data: Buffer; mimetype: string } | null = null
    const errors: string[] = []
    for (const u of urls) {
      try {
        file = await download(u)
        break
      } catch (e) {
        errors.push((e as Error).message)
      }
    }
    if (!file) throw new Error(`imagem não baixou (${errors.join('; ')})`)
    const name = ref.name || (ref.url ? undefined : await pocketCardName(ref.set, ref.num).catch(() => undefined))
    const text = pocketText(name, ref.set, ref.num)
    const mediaId = await createMedia(payload, req, prefix, file, { alt: text.alt, credit: CREDIT, creditUrl: ref.url ? undefined : pocketPageUrl(ref.set, ref.num) })
    return { mediaId, caption: text.caption }
  }

  // TG físico: imagem por link (se veio) ou pela Limitless
  if (ref.url) {
    const file = await download(ref.url)
    const name = ref.name || ref.ref
    const mediaId = await createMedia(payload, req, prefix, file, { alt: `Carta ${name}`, credit: CREDIT })
    return { mediaId, caption: name }
  }
  const card = await findCard(ref.ref)
  if (!card) throw new Error('carta não encontrada (use o nome em inglês ou "SET NÚMERO", ex.: MEG 77)')
  const text = cardText(card, colecoes, ref.name || ref.ref)
  // A mesma carta já guardada por outro nome ("Garchomp ex" e "Garchomp ex 111"): uma imagem só
  const same = await payload.find({ collection: 'media', where: { creditUrl: { equals: card.pageUrl } }, limit: 1, depth: 0, overrideAccess: true })
  if (same.docs[0]) return { mediaId: same.docs[0].id, caption: text.caption }
  const mediaId = await createMedia(payload, req, prefix, { data: card.data, mimetype: 'image/png' }, { alt: text.alt, credit: CREDIT, creditUrl: card.pageUrl })
  return { mediaId, caption: text.caption }
}

/** Todas as imagens do post, em paralelo, até o prazo. */
export const resolveBodyImages = async (
  payload: Payload,
  req: PayloadRequest | undefined,
  tokens: Record<string, ImageRef>,
  colecoes: { code: string; name_pt: string | null }[],
  opts: { deadline?: number } = {},
): Promise<BodyImagesResult> => {
  const entries = Object.entries(tokens)
  const out: BodyImagesResult = { images: {}, misses: [], pending: [] }
  // Mesma imagem repetida no post: baixa uma vez só
  const byKey = new Map<string, Promise<ResolvedImage>>()
  let next = 0
  const worker = async () => {
    while (next < entries.length) {
      const [token, ref] = entries[next++]
      if (opts.deadline && Date.now() > opts.deadline) {
        out.pending.push(token)
        continue
      }
      const key = cachePrefix(ref)
      if (!byKey.has(key)) byKey.set(key, resolveImage(payload, req, ref, colecoes))
      try {
        const img = await byKey.get(key)!
        // Legenda do envio vale mais que a da mídia reaproveitada
        out.images[token] = ref.kind === 'url' ? { ...img, caption: ref.caption ?? img.caption } : img
      } catch (e) {
        out.misses.push({ token, label: refLabel(ref), error: (e as Error).message })
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, entries.length) }, worker))
  return out
}

export { placeBodyImages, uploadNode } from './placeImages'
