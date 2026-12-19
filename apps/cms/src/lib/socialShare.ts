// Divulgação nas redes via Buffer (ativa com BUFFER_API_KEY).
import type { Payload } from 'payload'
import { createPost, getOrganizationId, resolveChannels, uploadImageFromUrl, type BufferService } from './buffer'
import { buildSocialTexts } from './socialText'

const WEB = () => (process.env.WEB_PUBLIC_URL || 'http://localhost:4321').replace(/\/$/, '')
const CMS = () => (process.env.CMS_PUBLIC_URL || 'http://localhost:3001').replace(/\/$/, '')

const MIN_AGE_MS = 5 * 60_000 // dá tempo do site ser reconstruído
const MAX_AGE_MS = 30 * 3600_000 // cobre a espera até o build diário das 18h; só envia quando a página já está no ar // nunca divulga post antigo ao ligar a integração
const CLAIM_MS = 5 * 60 * 1000
const MAX_ATTEMPTS = 3

// Divulgação automática DESLIGADA desde 19/12/2026 (decisão do Vini: o espelho do blog lotava o Instagram).
// Para religar uma rede, ponha SOCIAL_AUTO_CHANNELS no Netlify, ex.: "threads" ou "threads,twitter".
export const SERVICES: BufferService[] = (process.env.SOCIAL_AUTO_CHANNELS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter((s): s is BufferService => ['twitter', 'threads', 'instagram'].includes(s))
const LABEL: Record<BufferService, string> = { twitter: 'X', threads: 'Threads', instagram: 'Instagram' }

const absolute = (u?: string | null) => (!u ? null : u.startsWith('http') ? u : `${CMS()}${u}`)

export const postUrl = (p: any) => `${WEB()}/${p.category?.slug}/${p.slug}`

/** Imagem horizontal (X/Threads) e vertical 4:5 (Instagram) do post. */
export const postImages = (p: any) => {
  const hero = p.heroImage && typeof p.heroImage === 'object' ? p.heroImage : null
  const heroOg = absolute(hero?.sizes?.og?.url) ?? absolute(hero?.url)
  return {
    landscape: { url: heroOg ?? `${WEB()}/capas/${p.category?.slug}/${p.slug}.png`, name: `${p.slug}${heroOg?.match(/\.(jpe?g|png)$/i)?.[0] ?? (heroOg ? '.jpg' : '.png')}` },
    vertical: { url: `${WEB()}/social/${p.category?.slug}/${p.slug}.png`, name: `${p.slug}-4x5.png` },
  }
}

/** Textos finais: os do painel, ou gerados na hora se estiverem vazios. */
export const textsFor = (p: any) => {
  const auto = buildSocialTexts({
    title: p.title,
    dek: p.dek,
    isRumor: p.isRumor,
    content: p.content,
    url: postUrl(p),
    tagNames: (p.tags ?? []).map((t: any) => t?.name).filter(Boolean),
  })
  return {
    twitter: p.social?.x?.trim() || auto.x,
    threads: p.social?.threads?.trim() || auto.threads,
    instagram: p.social?.instagram?.trim() || auto.instagram,
  }
}

const isLive = async (url: string) => {
  try {
    const res = await fetch(url, { method: 'HEAD', redirect: 'follow' })
    return res.ok
  } catch {
    return false
  }
}

/**
 * Envia ao Buffer os posts publicados há 5 min–30 h que ainda não foram divulgados.
 * Chamado a cada 10 min (função agendada da Netlify ou o próprio servidor).
 */
export const shareDuePosts = async (payload: Payload) => {
  if (!process.env.BUFFER_API_KEY) return { skipped: 'BUFFER_API_KEY não configurada', shared: [] as string[] }
  const now = Date.now()
  const posts = await payload.find({
    collection: 'posts',
    depth: 1,
    limit: 20,
    pagination: false,
    overrideAccess: true,
    where: {
      and: [
        { _status: { equals: 'published' } },
        { 'social.enabled': { not_equals: false } },
        { publishedAt: { less_than_equal: new Date(now - MIN_AGE_MS).toISOString() } },
        { publishedAt: { greater_than_equal: new Date(now - MAX_AGE_MS).toISOString() } },
      ],
    },
  })
  if (!posts.docs.length) return { shared: [] as string[] }

  const existing = await payload.find({
    collection: 'social-shares',
    depth: 0,
    limit: 100,
    pagination: false,
    overrideAccess: true,
    where: { post: { in: posts.docs.map((p) => p.id) } },
  })
  const byPost = new Map(existing.docs.map((s: any) => [String(s.post), s]))

  const pending = posts.docs.filter((p) => {
    const s: any = byPost.get(String(p.id))
    // Nova tentativa só depois de 5 min, para duas rodadas simultâneas não enviarem o mesmo post.
    const idle = s && now - new Date(s.updatedAt).getTime() > CLAIM_MS
    return !s || (s.status === 'parcial' && (s.attempts ?? 0) < MAX_ATTEMPTS && idle)
  })
  if (!pending.length) return { shared: [] as string[] }

  const org = await getOrganizationId()
  if (!org) throw new Error('nenhuma organização encontrada no Buffer')
  const channels = await resolveChannels(org)
  if (!SERVICES.some((s) => channels[s])) return { skipped: 'nenhum canal conectado no Buffer', shared: [] as string[] }
  const shared: string[] = []

  for (const p of pending as any[]) {
    const url = postUrl(p)
    const imgs = postImages(p)
    // Espera o site estar no ar (página e capa vertical) antes de divulgar
    if (!(await isLive(url)) || !(await isLive(imgs.vertical.url))) {
      payload.logger.info(`[redes] aguardando o site publicar: ${url}`)
      continue
    }
    let prev: any = byPost.get(String(p.id))
    // Reserva o post ANTES de enviar: o índice único em post_id barra uma segunda rodada simultânea.
    try {
      if (prev) prev = await payload.update({ collection: 'social-shares', id: prev.id, data: { log: prev.log ?? '' }, overrideAccess: true })
      else prev = await payload.create({ collection: 'social-shares', data: { title: p.title, post: p.id, status: 'parcial', attempts: 0, sentChannels: '', log: '' }, overrideAccess: true })
    } catch {
      payload.logger.info(`[redes] já em envio por outra rodada: ${p.title}`)
      continue
    }
    const done = new Set<string>((prev?.sentChannels ?? '').split(',').map((s: string) => s.trim()).filter(Boolean))
    const texts = textsFor(p)
    const mode = p.social?.mode === 'fila' ? 'addToQueue' : 'shareNow'
    const lines: string[] = []
    const assetCache = new Map<string, string>()

    for (const service of SERVICES) {
      const channelId = channels[service]
      if (!channelId || done.has(service)) continue
      try {
        const img = service === 'instagram' ? imgs.vertical : imgs.landscape
        let imageId = assetCache.get(img.url)
        if (!imageId) {
          imageId = await uploadImageFromUrl(img.url, img.name, org)
          assetCache.set(img.url, imageId)
        }
        const id = await createPost({ channelId, service, mode, text: texts[service], imageId })
        done.add(service)
        lines.push(`${LABEL[service]}: ok (${id})`)
      } catch (e) {
        lines.push(`${LABEL[service]}: erro — ${(e as Error).message}`)
      }
    }

    const wanted = SERVICES.filter((s) => channels[s])
    const complete = wanted.every((s) => done.has(s))
    const attempts = (prev?.attempts ?? 0) + 1
    const status: 'enviado' | 'parcial' | 'falhou' = complete ? 'enviado' : attempts >= MAX_ATTEMPTS ? 'falhou' : 'parcial'
    const stamp = new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
    const data = {
      title: p.title,
      post: p.id,
      status,
      attempts,
      sentChannels: [...done].join(', '),
      log: [`${stamp} (${mode === 'shareNow' ? 'agora' : 'fila'})`, ...lines, prev?.log ?? ''].join('\n').trim(),
    }
    await payload.update({ collection: 'social-shares', id: prev.id, data, overrideAccess: true })
    payload.logger.info(`[redes] ${p.title}: ${status} — ${lines.join(' | ')}`)
    if (complete) shared.push(p.title)
  }
  return { shared }
}
