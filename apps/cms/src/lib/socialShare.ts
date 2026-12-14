// Divulgação nas redes via Buffer (ativa com BUFFER_API_KEY).
import type { Payload } from 'payload'
import { createPost, getOrganizationId, resolveChannels, uploadImageFromUrl, type BufferService } from './buffer'
import { buildSocialTexts } from './socialText'

const WEB = () => (process.env.WEB_PUBLIC_URL || 'http://localhost:4321').replace(/\/$/, '')
const CMS = () => (process.env.CMS_PUBLIC_URL || 'http://localhost:3001').replace(/\/$/, '')

const MIN_AGE_MS = 5 * 60_000 // dá tempo do site ser reconstruído
const MAX_AGE_MS = 48 * 3600_000 // nunca divulga post antigo ao ligar a integração
const MAX_ATTEMPTS = 3

const SERVICES: BufferService[] = ['twitter', 'threads', 'instagram']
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
 * Envia ao Buffer os posts publicados há 5 min–48 h que ainda não foram divulgados.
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
    return !s || (s.status === 'parcial' && (s.attempts ?? 0) < MAX_ATTEMPTS)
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
    const prev: any = byPost.get(String(p.id))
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
    if (prev) await payload.update({ collection: 'social-shares', id: prev.id, data, overrideAccess: true })
    else await payload.create({ collection: 'social-shares', data, overrideAccess: true })
    payload.logger.info(`[redes] ${p.title}: ${status} — ${lines.join(' | ')}`)
    if (complete) shared.push(p.title)
  }
  return { shared }
}
