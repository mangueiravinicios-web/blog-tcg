import { autoHeroImage } from './officialImage'
import type { Payload, PayloadRequest } from 'payload'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { createHash } from 'crypto'
import { richTextEditor } from '../lexical'
import { block } from './lexicalBuild'
import { POST_FORMATS } from './templates'
import { toSlug } from './slugify'

/**
 * Formato aceito pela API de importação (agentes de IA) e pelo importador de arquivos .md.
 * Documentação completa: docs/API-AGENTES.md
 */
export type ImportOffer = {
  store: string
  price: number
  note?: string
  availability?: 'em-estoque' | 'pre-venda' | 'esgotado'
  url?: string
}

export type ImportInput = {
  externalId?: string
  title: string
  /** Título curto para o Google (até 60 caracteres) */
  seoTitle?: string
  dek: string
  format?: (typeof POST_FORMATS)[number]['value']
  category: string // slug ou nome da editoria
  tags?: (string | { name: string; kind?: string })[]
  markdown?: string
  content?: unknown // Lexical JSON pronto (alternativa ao markdown)
  sources?: { name: string; url?: string; language?: string }[]
  isRumor?: boolean
  evergreen?: boolean
  faq?: { question: string; answer: string }[]
  dataAsOf?: string
  agentNotes?: string
  scheduledFor?: string // sugestão de horário (o dono confirma)
  /** Uma imagem ou uma lista em ordem de preferência (a primeira que baixar vira a capa) */
  heroImage?: HeroImageInput | HeroImageInput[]
  /** Página oficial (pokemon.com, Copag…) de onde tirar a imagem, se não vier heroImage */
  imagePage?: string
  priceTable?: { title?: string; product?: string; surveyDate?: string; footnote?: string; offers: ImportOffer[] }
  whereToBuy?: { title?: string; items: ImportOffer[] }
  /** Caixa de destaque (ex.: "só o Meowth ex vale mais de R$ 50") */
  highlight?: { title?: string; text: string; kind?: 'info' | 'atencao' | 'rumor' | 'atualizacao' }
  cardValue?: { title?: string; productPrice?: number; surveyDate?: string; priceSource?: string; note?: string; cards: { name: string; qty?: number; unitPrice?: number; mypPrice?: number }[] }
  verdict?: { audience: string; rating: 'vale' | 'depende' | 'nao-vale' | 'abusivo'; text: string }[]
  /** Textos para as redes (opcional; se faltar, o painel gera ao aprovar) */
  social?: { x?: string; threads?: string; instagram?: string; mode?: 'agora' | 'fila' }
  topCut?: { title?: string; sourceUrl?: string; rows: { placement: string; player: string; country?: string; deck: string; url?: string }[] }
}

export type HeroImageInput = { url: string; alt: string; credit?: string; creditUrl?: string }

export type ImportResult =
  | { ok: true; id: string | number; slug: string; status: 'created' | 'duplicate'; adminUrl: string; imageWarning?: string }
  | { ok: false; error: string; input?: string }

const FORMATS = new Set<string>(POST_FORMATS.map((f) => f.value))

export const validateImport = (input: any): string | null => {
  if (!input || typeof input !== 'object') return 'Corpo inválido'
  if (!input.title || typeof input.title !== 'string') return 'title é obrigatório'
  if (!input.dek || typeof input.dek !== 'string') return 'dek (linha fina) é obrigatório'
  if (!input.category) return 'category é obrigatório'
  if (!input.markdown && !input.content) return 'markdown ou content é obrigatório'
  if (input.format && !FORMATS.has(input.format)) return `format inválido. Use: ${[...FORMATS].join(', ')}`
  return null
}

const findOrCreate = async (
  payload: Payload,
  req: PayloadRequest,
  collection: 'stores' | 'tags',
  name: string,
  extra: Record<string, unknown> = {},
) => {
  const slug = toSlug(name)
  const where =
    collection === 'tags'
      ? { or: [{ slug: { equals: slug } }, { name: { equals: name } }] }
      : { name: { equals: name } }
  const found = await payload.find({ collection, where: where as any, limit: 1, depth: 0, req })
  if (found.docs[0]) return found.docs[0].id
  const created = await payload.create({ collection, data: { name, ...extra } as any, req, depth: 0 })
  return created.id
}

const offerToRow = async (payload: Payload, req: PayloadRequest, o: ImportOffer) => ({
  store: await findOrCreate(payload, req, 'stores', o.store),
  price: o.price,
  note: o.note,
  availability: o.availability ?? 'em-estoque',
  url: o.url,
})

const IMAGE_UA = 'Mozilla/5.0 (compatible; NocauteTCGBot/1.0; +https://nocautetcg.com.br)'

export type CoverFile = { data: Buffer; mimetype: string; name: string; alt: string; credit?: string; creditUrl?: string }

/** Grava um arquivo de imagem na Biblioteca de mídia (usado pelo /colar e pelas URLs do cabeçalho). Devolve o id. */
export const saveCoverMedia = async (payload: Payload, req: PayloadRequest, f: CoverFile) => {
  const doc = await payload.create({
    collection: 'media',
    data: { alt: f.alt, credit: f.credit, creditUrl: f.creditUrl } as any,
    file: { data: f.data, mimetype: f.mimetype, name: f.name, size: f.data.length },
    req,
  })
  return doc.id
}

/** Troca só a capa do post. overrideAccess: o agente não ganha outras permissões de edição no post. */
export const setPostCover = (payload: Payload, postId: string | number, mediaId: string | number) =>
  payload.update({ collection: 'posts', id: postId, data: { heroImage: mediaId } as any, overrideAccess: true })

const uploadImage = async (payload: Payload, req: PayloadRequest, img: HeroImageInput) => {
  const res = await fetch(img.url, { headers: { 'User-Agent': IMAGE_UA, Accept: 'image/*' }, redirect: 'follow' })
  if (!res.ok) throw new Error(`Não consegui baixar a imagem (${res.status})`)
  const type = res.headers.get('content-type') ?? 'image/jpeg'
  if (!type.startsWith('image/')) throw new Error('A URL da imagem não aponta para uma imagem')
  const data = Buffer.from(await res.arrayBuffer())
  if (data.length > 15 * 1024 * 1024) throw new Error('Imagem maior que 15 MB')
  const ext = type.split('/')[1]?.split(';')[0] ?? 'jpg'
  const name = `${toSlug(img.alt) ?? 'imagem'}-${Date.now().toString(36)}.${ext}`
  return saveCoverMedia(payload, req, { data, mimetype: type, name, alt: img.alt, credit: img.credit, creditUrl: img.creditUrl })
}

/**
 * Capa do post: tenta as URLs do cabeçalho (heroImage, em ordem) e, se nenhuma servir, a busca automática
 * da foto oficial nas páginas citadas. Devolve o id da mídia ou o aviso para o revisor.
 */
const resolveCover = async (payload: Payload, req: PayloadRequest, input: ImportInput) => {
  let heroImage: string | number | undefined
  const imageErrors: string[] = []
  const candidates = (Array.isArray(input.heroImage) ? input.heroImage : input.heroImage ? [input.heroImage] : []).filter((i) => i?.url)
  for (const img of candidates) {
    try {
      heroImage = await uploadImage(payload, req, { ...img, alt: img.alt || input.title })
      break
    } catch (e) {
      imageErrors.push(`${img.url}: ${(e as Error).message}`)
      payload.logger.warn(`[import] imagem ignorada: ${(e as Error).message}`)
    }
  }
  // Sem imagem: tenta a foto oficial nas páginas citadas (oficiais primeiro, depois lojas)
  if (!heroImage) {
    try {
      const pages = [
        ...(input.imagePage ? [{ url: input.imagePage }] : []),
        ...(input.sources ?? []).filter((s) => s.url).map((s) => ({ url: s.url!, name: s.name })),
        ...(input.priceTable?.offers ?? []).filter((o) => o.url).map((o) => ({ url: o.url!, name: o.store })),
        ...(input.whereToBuy?.items ?? []).filter((o) => o.url).map((o) => ({ url: o.url!, name: o.store })),
      ]
      heroImage = (await autoHeroImage(payload, req, { title: input.title, pages })) ?? undefined
    } catch (e) {
      imageErrors.push(`busca automática: ${(e as Error).message}`)
      payload.logger.warn(`[import] busca de imagem falhou: ${(e as Error).message}`)
    }
  }
  const imageWarning = heroImage
    ? undefined
    : `Sem imagem de destaque. ${imageErrors.length ? `Tentativas: ${imageErrors.join(' | ')}` : 'Nenhuma URL de imagem nem página oficial com foto.'}`.slice(0, 1000)
  return { heroImage, imageWarning }
}

/** Troca parágrafos-marcador ({{priceTable}} etc.) pelos blocos; o que sobrar vai para o fim. */
const placeBlocks = (content: any, blocks: Record<string, any | undefined>) => {
  const children: any[] = content?.root?.children ?? []
  const used = new Set<string>()
  const out = children.map((node) => {
    if (node?.type !== 'paragraph') return node
    const t = (node.children ?? []).map((c: any) => c.text ?? '').join('').trim()
    const m = t.match(/^\{\{\s*(highlight|priceTable|cardValue|whereToBuy|verdict|topCut)\s*\}\}$/)
    if (m && blocks[m[1]]) {
      used.add(m[1])
      return blocks[m[1]]
    }
    return node
  }).filter((node) => {
    // remove marcadores sem bloco correspondente
    if (node?.type !== 'paragraph') return true
    const t = (node.children ?? []).map((c: any) => c.text ?? '').join('').trim()
    return !/^\{\{\s*\w+\s*\}\}$/.test(t)
  })
  // Destaque sem marcador entra logo depois do primeiro parágrafo
  if (blocks.highlight && !used.has('highlight')) {
    const firstP = out.findIndex((n) => n?.type === 'paragraph')
    out.splice(firstP >= 0 ? firstP + 1 : 0, 0, blocks.highlight)
  }
  for (const key of ['priceTable', 'cardValue', 'verdict', 'topCut', 'whereToBuy']) {
    if (blocks[key] && !used.has(key)) out.push(blocks[key])
  }
  content.root.children = out
  return content
}

export const importPost = async (
  payload: Payload,
  req: PayloadRequest,
  input: ImportInput,
  origin: 'agente' | 'arquivo',
  /** skipCover: quem chama já tem a capa (foto enviada no /colar) — não baixa nem busca imagem */
  opts: { skipCover?: boolean } = {},
): Promise<ImportResult> => {
  const error = validateImport(input)
  if (error) return { ok: false, error, input: input?.title }

  const externalId =
    input.externalId ?? createHash('sha256').update(`${input.title}|${input.sources?.[0]?.url ?? ''}`).digest('hex').slice(0, 24)

  const dup = await payload.find({
    collection: 'posts',
    where: { externalId: { equals: externalId } },
    limit: 1,
    depth: 0,
    draft: true,
    req,
  })
  const adminBase = `${process.env.CMS_PUBLIC_URL ?? ''}/admin/collections/posts`
  if (dup.docs[0]) {
    const existing = dup.docs[0] as any
    let imageWarning: string | undefined
    // Post já existia sem capa e o reenvio traz imagem: só põe a capa
    if (!opts.skipCover && !existing.heroImage && input.heroImage) {
      const cover = await resolveCover(payload, req, input)
      if (cover.heroImage) await setPostCover(payload, existing.id, cover.heroImage)
      imageWarning = cover.imageWarning
    }
    return { ok: true, id: existing.id, slug: existing.slug as string, status: 'duplicate', adminUrl: `${adminBase}/${existing.id}`, imageWarning }
  }

  const catSlug = toSlug(input.category)
  const cat = await payload.find({
    collection: 'categories',
    where: { or: [{ slug: { equals: catSlug } }, { name: { equals: input.category } }] },
    limit: 1,
    depth: 0,
    req,
  })
  if (!cat.docs[0]) return { ok: false, error: `Editoria não encontrada: ${input.category}`, input: input.title }

  const tagIds = []
  for (const t of input.tags ?? []) {
    const name = typeof t === 'string' ? t : t.name
    if (!name?.trim()) continue
    tagIds.push(await findOrCreate(payload, req, 'tags', name.trim(), typeof t === 'string' ? {} : { kind: t.kind ?? 'outro' }))
  }

  let content: any = input.content
  if (!content && input.markdown) {
    const editorConfig = await editorConfigFactory.fromEditor({ config: payload.config, editor: richTextEditor })
    content = convertMarkdownToLexical({ editorConfig, markdown: input.markdown })
  }

  const blocks: Record<string, any> = {}
  if (input.priceTable?.offers?.length) {
    blocks.priceTable = block('priceTable', {
      title: input.priceTable.title ?? 'Preços no Brasil',
      product: input.priceTable.product,
      surveyDate: input.priceTable.surveyDate ?? new Date().toISOString(),
      footnote: input.priceTable.footnote,
      offers: await Promise.all(input.priceTable.offers.map((o) => offerToRow(payload, req, o))),
    })
  }
  if (input.whereToBuy?.items?.length) {
    blocks.whereToBuy = block('whereToBuy', {
      title: input.whereToBuy.title ?? 'Onde comprar',
      items: await Promise.all(input.whereToBuy.items.map((o) => offerToRow(payload, req, o))),
    })
  }
  if (input.highlight?.text) blocks.highlight = block('callout', { kind: input.highlight.kind ?? 'info', title: input.highlight.title ?? 'Destaque', text: input.highlight.text })
  if (input.cardValue?.cards?.length) blocks.cardValue = block('cardValue', { title: 'Vale mais fechado ou aberto?', priceSource: 'Liga Pokémon e MYP Cards', ...input.cardValue })
  if (input.verdict?.length) blocks.verdict = block('verdict', { items: input.verdict })
  if (input.topCut?.rows?.length) blocks.topCut = block('topCut', { ...input.topCut, title: input.topCut.title ?? 'Top 8' })
  content = placeBlocks(content, blocks)

  const { heroImage, imageWarning } = opts.skipCover ? { heroImage: undefined, imageWarning: undefined } : await resolveCover(payload, req, input)
  // Sem capa: avisa o revisor nas notas (e quem importou, no retorno)
  const agentNotes = [input.agentNotes, imageWarning && `⚠ ${imageWarning}`].filter(Boolean).join('\n\n') || undefined

  const doc = await payload.create({
    collection: 'posts',
    draft: true,
    req,
    depth: 0,
    data: {
      title: input.title.trim(),
      dek: input.dek.trim(),
      format: input.format ?? 'noticia',
      category: cat.docs[0].id,
      tags: tagIds,
      content,
      sources: input.sources ?? [],
      isRumor: Boolean(input.isRumor),
      evergreen: Boolean(input.evergreen),
      faq: input.faq ?? [],
      dataAsOf: input.dataAsOf,
      agentNotes,
      scheduledFor: input.scheduledFor,
      heroImage,
      ...(input.social ? { social: { enabled: true, mode: input.social.mode ?? 'agora', x: input.social.x, threads: input.social.threads, instagram: input.social.instagram } } : {}),
      ...(input.seoTitle ? { meta: { title: input.seoTitle.slice(0, 70), description: input.dek.trim().slice(0, 160) } } : {}),
      externalId,
      origin,
      editorialStatus: 'revisao',
      _status: 'draft',
    } as any,
  })

  return { ok: true, id: doc.id, slug: doc.slug as string, status: 'created', adminUrl: `${adminBase}/${doc.id}`, imageWarning }
}
