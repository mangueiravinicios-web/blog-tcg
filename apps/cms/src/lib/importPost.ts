import { autoHeroImage } from './officialImage'
import { tokenizeCards } from './cardTokens'
import { cardText } from './cardImages'
import { metaDescription } from './metaDescription'
import type { Payload, PayloadRequest } from 'payload'
import { findCard } from './cardImages'
import { loadColecoes, localizeSetNames } from './colecoes'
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
  /** Descrição para o Google (até ~155 caracteres). Sem ela, a linha fina cortada numa palavra inteira. */
  metaDescription?: string
  /**
   * Revisão de um post JÁ PUBLICADO: grava uma versão rascunho por cima (o publicado continua no ar),
   * marca "Em revisão" e avisa no Telegram. Exige postId. Publicar a revisão continua sendo no painel.
   */
  revisaPublicado?: boolean
  /** Post a atualizar (obrigatório com revisaPublicado) */
  postId?: string | number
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
  /** Atalho para uma imagem por link: o painel baixa (JPG, PNG ou WebP, até 5 MB) e põe como capa */
  heroImageUrl?: string
  heroImageAlt?: string
  heroImageCredit?: string
  heroImageCreditUrl?: string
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
  | { ok: true; id: string | number; slug: string; status: 'created' | 'updated' | 'duplicate'; adminUrl: string; imageWarning?: string; notice?: string }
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

/** Troca só a capa do post (como o usuário de quem enviou: agente continua sem publicar). */
export const setPostCover = (payload: Payload, req: PayloadRequest, postId: string | number, mediaId: string | number) =>
  payload.update({ collection: 'posts', id: postId, draft: true, req, depth: 0, data: { heroImage: mediaId } as any, context: { skipTelegram: true } })

export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const COVER_MAX = 5 * 1024 * 1024

const uploadImage = async (payload: Payload, req: PayloadRequest, img: HeroImageInput) => {
  if (!/^https?:\/\//i.test(img.url)) throw new Error('o link da imagem precisa começar com http:// ou https://')
  const res = await fetch(img.url, {
    headers: { 'User-Agent': IMAGE_UA, Accept: 'image/*' },
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`não consegui baixar a imagem (HTTP ${res.status})`)
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  if (!COVER_TYPES.includes(type)) throw new Error(`o link não é JPG, PNG ou WebP (${type || 'tipo desconhecido'})`)
  const declared = Number(res.headers.get('content-length') ?? 0)
  if (declared > COVER_MAX) throw new Error('imagem maior que 5 MB')
  const data = Buffer.from(await res.arrayBuffer())
  if (data.length > COVER_MAX) throw new Error('imagem maior que 5 MB')
  const ext = type === 'image/jpeg' ? 'jpg' : type.split('/')[1]
  const name = `${toSlug(img.alt) ?? 'imagem'}-${Date.now().toString(36)}.${ext}`
  return saveCoverMedia(payload, req, { data, mimetype: type, name, alt: img.alt, credit: img.credit, creditUrl: img.creditUrl })
}

/** Junta heroImageUrl (atalho) e heroImage (uma ou várias), na ordem de preferência. */
export const coverCandidates = (input: ImportInput): HeroImageInput[] => {
  const list: HeroImageInput[] = []
  if (input.heroImageUrl?.trim()) {
    list.push({ url: input.heroImageUrl.trim(), alt: input.heroImageAlt?.trim() || input.title, credit: input.heroImageCredit, creditUrl: input.heroImageCreditUrl })
  }
  const extra = Array.isArray(input.heroImage) ? input.heroImage : input.heroImage ? [input.heroImage] : []
  return [...list, ...extra.filter((i) => i?.url)]
}

/**
 * Capa do post: tenta as URLs do cabeçalho (heroImage, em ordem) e, se nenhuma servir, a busca automática
 * da foto oficial nas páginas citadas. Devolve o id da mídia ou o aviso para o revisor.
 */
const resolveCover = async (payload: Payload, req: PayloadRequest, input: ImportInput) => {
  let heroImage: string | number | undefined
  const imageErrors: string[] = []
  const candidates = coverCandidates(input)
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

/**
 * O editor não tem tabela: tabela em markdown viraria texto corrido ("JogadorVale a pena").
 * Vira lista: 2 colunas → "**célula 1:** célula 2"; mais colunas → "**Coluna:** valor · **Coluna:** valor".
 */
export const tablesToLists = (md: string) => {
  const lines = md.split('\n')
  const out: string[] = []
  const cells = (l: string) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
  for (let i = 0; i < lines.length; i++) {
    const isSep = (l?: string) => !!l && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l)
    if (/^\s*\|.*\|\s*$/.test(lines[i]) && isSep(lines[i + 1])) {
      const head = cells(lines[i])
      i += 2
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        const row = cells(lines[i])
        out.push(
          head.length === 2
            ? `- **${row[0]}:** ${row[1] ?? ''}`
            : `- ${row.map((c, k) => (head[k] ? `**${head[k]}:** ${c}` : c)).join(' · ')}`,
        )
        i++
      }
      out.push('')
      i--
      continue
    }
    out.push(lines[i])
  }
  return out.join('\n')
}

const brlToNumber = (v: string) => Number(v.replace(/\./g, '').replace(',', '.'))

/**
 * Números que não batem: todo valor em R$ do texto (linha fina, corpo, FAQ, destaque) precisa aparecer
 * nas tabelas do post (preços, onde comprar, valor das cartas), com folga de R$ 1 para arredondamento.
 * Só avisa o revisor; não bloqueia.
 */
export const numberWarnings = (input: ImportInput): string[] => {
  const known: number[] = []
  for (const o of [...(input.priceTable?.offers ?? []), ...(input.whereToBuy?.items ?? [])]) if (typeof o.price === 'number') known.push(o.price)
  const cv = input.cardValue
  if (cv?.productPrice) known.push(cv.productPrice)
  for (const c of cv?.cards ?? []) for (const v of [c.unitPrice, c.mypPrice]) if (typeof v === 'number') known.push(v)
  if (!known.length) return []
  const text = [input.dek, input.markdown, input.highlight?.text, ...(input.faq ?? []).map((f) => f.answer)].filter(Boolean).join('\n')
  const found = new Set<string>()
  for (const m of text.matchAll(/R\$\s?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/g)) {
    const v = brlToNumber(m[1])
    if (v >= 5 && !known.some((k) => Math.abs(k - v) <= 1)) found.add(m[0].replace(/\s+/g, ' '))
  }
  return found.size ? [`Conferir números: ${[...found].join(', ')} no texto não aparece(m) nas tabelas do post.`] : []
}

/** Autoria dos posts feitos pelos agentes: quem aparece como autor no site (o dono, que revisa e assina). */
const defaultAuthors = async (payload: Payload) => {
  const { docs } = await payload.find({ collection: 'users', where: { showAsAuthor: { equals: true } }, limit: 1, depth: 0, overrideAccess: true, sort: 'createdAt' })
  return docs.map((u) => u.id)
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
  opts: {
    /** Quem chama já tem a capa (foto enviada no /colar): não baixa nem busca imagem */
    skipCover?: boolean
    /** Post que este envio atualiza (o rascunho ligado à pauta). Sem isso, procura pelo externalId. */
    postId?: string | number
  } = {},
): Promise<ImportResult> => {
  const error = validateImport(input)
  if (error) return { ok: false, error, input: input?.title }

  const externalId =
    input.externalId ?? createHash('sha256').update(`${input.title}|${input.sources?.[0]?.url ?? ''}`).digest('hex').slice(0, 24)
  const adminBase = `${process.env.CMS_PUBLIC_URL ?? ''}/admin/collections/posts`

  // Post já existente: o da pauta (repostagem) ou o mesmo externalId
  let existing: any = null
  const targetId = input.revisaPublicado ? (input.postId ?? opts.postId) : (opts.postId ?? input.postId)
  if (input.revisaPublicado && !targetId) return { ok: false, error: 'revisaPublicado precisa de postId (o número do post publicado).', input: input.title }
  if (targetId) {
    existing = await payload.findByID({ collection: 'posts', id: targetId, depth: 0, draft: true, overrideAccess: true }).catch(() => null)
    if (!existing && input.revisaPublicado) return { ok: false, error: `Post ${targetId} não encontrado.`, input: input.title }
  }
  if (!existing) {
    const dup = await payload.find({ collection: 'posts', where: { externalId: { equals: externalId } }, limit: 1, depth: 0, draft: true, overrideAccess: true })
    existing = dup.docs[0] ?? null
  }
  // Revisão de publicado: o documento principal está publicado (a última versão pode já ser uma revisão em rascunho)
  let reviewPublished = false
  if (existing && input.revisaPublicado) {
    const live = await payload.findByID({ collection: 'posts', id: existing.id, depth: 0, draft: false, overrideAccess: true }).catch(() => null)
    if (live?._status !== 'published') return { ok: false, error: `O post ${existing.id} não está publicado; envie sem revisaPublicado.`, input: input.title }
    reviewPublished = true
  }
  if (existing && !reviewPublished) {
    const editable = ['rascunho', 'revisao'].includes(existing.editorialStatus) && existing._status !== 'published'
    if (!editable) {
      return {
        ok: true,
        id: existing.id,
        slug: existing.slug,
        status: 'duplicate',
        adminUrl: `${adminBase}/${existing.id}`,
        notice: 'Este post já foi aprovado ou publicado, então o envio não alterou nada. Para revisar um publicado, reenvie com revisaPublicado: true e postId.',
      }
    }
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

  // Nomes de coleção em português (tabela blog.colecoes) no título, linha fina e texto
  const colecoes = await loadColecoes(payload)
  const setNotes: string[] = []
  for (const key of ['title', 'dek', 'markdown'] as const) {
    if (typeof input[key] !== 'string' || !input[key]) continue
    // título e linha fina: só o nome PT; no texto, a 1ª menção leva o inglês entre parênteses
    const r = localizeSetNames(input[key] as string, colecoes, key === 'markdown')
    ;(input as any)[key] = r.markdown
    setNotes.push(...r.changed)
  }

  // Formulário do /colar manda CRLF: o \r grudava parágrafos (marcador de carta e {{verdict}} viravam texto)
  if (input.markdown) input.markdown = input.markdown.replace(/\r\n?/g, '\n')
  let content: any = input.content
  const cardTokens: Record<string, string> = {}
  if (!content && input.markdown) {
    // Cartas no texto: linha "[[carta: Mega Lucario ex]]" ou "[[carta: MEG 77]]" vira a imagem da carta
    const { md, tokens } = tokenizeCards(input.markdown)
    Object.assign(cardTokens, tokens)
    const editorConfig = await editorConfigFactory.fromEditor({ config: payload.config, editor: richTextEditor })
    content = convertMarkdownToLexical({ editorConfig, markdown: tablesToLists(md) })
  }
  const cardMisses: string[] = []
  if (content && Object.keys(cardTokens).length) {
    // Marcador colado em outro texto (linha sem parágrafo próprio): separa num parágrafo só dele
    const split: any[] = []
    for (const node of content.root?.children ?? []) {
      const text = node?.type === 'paragraph' ? (node.children ?? []).map((c: any) => c.text ?? '').join('') : ''
      if (!/CARTATOKEN\d+X/.test(text) || cardTokens[text.trim()]) {
        split.push(node)
        continue
      }
      const kids = (node.children ?? []).flatMap((c: any) => {
        if (typeof c.text !== 'string' || !/CARTATOKEN\d+X/.test(c.text)) return [c]
        return c.text.split(/(CARTATOKEN\d+X)/).filter((t: string) => t.trim()).map((t: string) => ({ ...c, text: t.trim() }))
      })
      let buf: any[] = []
      const flush = () => { if (buf.length) split.push({ ...node, children: buf }); buf = [] }
      for (const k of kids) {
        if (typeof k.text === 'string' && cardTokens[k.text]) { flush(); split.push({ ...node, children: [{ ...k }] }) }
        else buf.push(k)
      }
      flush()
    }
    // Cartas em paralelo (busca/download) e imagem já guardada reaproveitada: post com 20+ cartas não estoura o tempo
    const pool = async <T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> => {
      const out: R[] = new Array(items.length)
      let i = 0
      await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
        while (i < items.length) { const k = i++; out[k] = await fn(items[k]) }
      }))
      return out
    }
    const names = [...new Set(Object.values(cardTokens))]
    const found = await pool(names, 6, (n) => findCard(n).catch(() => null))
    const byName = new Map<string, any>()
    // Nomes diferentes que caem na mesma carta (ex.: "Garchomp ex" e "Garchomp ex 111") usam UMA imagem só
    const byPage = new Map<string, Promise<any>>()
    await pool(names.map((n, k) => [n, found[k]] as const), 4, async ([name, card]) => {
      if (!card) return
      const cardInfo = cardText(card, colecoes, name)
      if (!byPage.has(card.pageUrl)) byPage.set(card.pageUrl, (async () => {
      const existing = await payload.find({ collection: 'media', where: { creditUrl: { equals: card.pageUrl } }, limit: 1, depth: 0, overrideAccess: true })
      if (existing.docs[0]) return existing.docs[0]
      // Fora da transação do post (sem req): se uma imagem falhar, só ela fica de fora — o post grava mesmo assim
      return payload.create({
        collection: 'media',
        data: { alt: cardInfo.alt, credit: 'Divulgação/The Pokémon Company', creditUrl: card.pageUrl },
        file: { data: card.data, mimetype: 'image/png', name: `carta-${name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.png`, size: card.data.length },
        overrideAccess: true,
      }).catch((err) => { payload.logger.warn({ err, msg: `[cartas] falhou ao gravar ${name}` }); return null })
      })())
      const media = await byPage.get(card.pageUrl)
      if (media) byName.set(name, { media, cardInfo })
    })
    const children: any[] = []
    for (const node of split) {
      const text = node?.type === 'paragraph' ? (node.children ?? []).map((c: any) => c.text ?? '').join('').trim() : ''
      const name = cardTokens[text]
      if (!name) {
        children.push(node)
        continue
      }
      const hit = byName.get(name)
      if (!hit) {
        if (!cardMisses.includes(name)) cardMisses.push(name)
        continue
      }
      // Legenda no próprio nó (fields.caption): a figcaption mostra o nome e o crédito fica ao lado
      children.push({ type: 'upload', version: 3, format: '', id: Math.random().toString(16).slice(2, 14) + Date.now().toString(16), fields: { caption: hit.cardInfo.caption }, relationTo: 'media', value: hit.media.id })
    }
    content = { ...content, root: { ...content.root, children } }
  }

  const missNotice = cardMisses.length
    ? `⚠ Carta não encontrada (sem imagem no texto): ${cardMisses.join('; ')}. Use nome em inglês + número (ex.: "Mega Gengar ex 056/094") ou SET NÚMERO (ex.: "PFL 56").`
    : ''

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

  // Capa. Num post existente: imagem nova só se o envio trouxer link; sem link, mantém a capa que já tinha.
  let heroImage: string | number | undefined
  let imageWarning: string | undefined
  const hasNewImage = coverCandidates(input).length > 0 || Boolean(input.imagePage)
  if (!opts.skipCover) {
    if (!existing || hasNewImage || !existing.heroImage) {
      const cover = await resolveCover(payload, req, input)
      heroImage = cover.heroImage
      imageWarning = cover.imageWarning
    }
  }
  if (existing && heroImage === undefined && existing.heroImage) {
    heroImage = typeof existing.heroImage === 'object' ? existing.heroImage.id : existing.heroImage
    if (imageWarning) imageWarning = `${imageWarning} A capa anterior foi mantida.`
  }
  // Sem capa: avisa o revisor nas notas (e quem importou, no retorno)
  const agentNotes =
    [
      input.agentNotes,
      imageWarning && `⚠ ${imageWarning}`,
      ...numberWarnings(input).map((w) => `⚠ ${w}`),
      setNotes.length && `Nomes de coleção trocados para o português: ${[...new Set(setNotes)].join('; ')}.`,
      input.markdown && !input.content && Object.keys(cardTokens).length === cardMisses.length &&
        `⚠ Post sem imagem de carta. Se o texto cita cartas, inclua 1 a 3 linhas [[carta: <nome em inglês ou SET NÚMERO>]].`,
      cardMisses.length && `⚠ Carta não encontrada para imagem: ${cardMisses.join(', ')} (use o nome em inglês ou "SET NÚMERO", ex.: MEG 77).`,
    ].filter(Boolean).join('\n\n') || undefined

  const data = {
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
    heroImage: heroImage ?? null,
    ...(input.social ? { social: { enabled: true, mode: input.social.mode ?? 'agora', x: input.social.x, threads: input.social.threads, instagram: input.social.instagram } } : {}),
    // Description sempre gravada: a do cabeçalho (metaDescription) ou a linha fina cortada sem partir palavra
    meta: {
      ...(existing?.meta ?? {}),
      ...(input.seoTitle ? { title: input.seoTitle.trim().slice(0, 70) } : {}),
      description: metaDescription(input.metaDescription?.trim() || input.dek),
    },
    origin,
    editorialStatus: 'revisao',
    _status: 'draft',
    ...(existing ? {} : { authors: await defaultAuthors(payload) }),
  }

  if (existing) {
    // Atualiza o rascunho em revisão (mantém slug e externalId originais). Nunca publica.
    // Revisão de publicado: draft: true grava só uma versão nova; o publicado segue no ar até alguém publicar no painel
    const doc = await payload.update({
      collection: 'posts',
      id: existing.id,
      draft: true,
      req,
      depth: 0,
      data: data as any,
      context: { skipTelegram: Boolean(opts.skipCover), reviewPublished },
    })
    return {
      ok: true,
      id: doc.id,
      slug: doc.slug as string,
      status: 'updated',
      adminUrl: `${adminBase}/${doc.id}`,
      imageWarning,
      notice: [reviewPublished ? 'Revisão gravada como rascunho sobre o post publicado (o publicado continua no ar). Publique a revisão no painel.' : '', missNotice].filter(Boolean).join(' ') || undefined,
    }
  }

  const doc = await payload.create({ collection: 'posts', draft: true, req, depth: 0, data: { ...data, externalId } as any, context: { skipTelegram: Boolean(opts.skipCover) } })
  return { ok: true, id: doc.id, slug: doc.slug as string, status: 'created', adminUrl: `${adminBase}/${doc.id}`, imageWarning, notice: missNotice }
}
