import type { Endpoint } from 'payload'
import { sameStory, titleWords } from '../lib/collect/dedupe'

/**
 * POST /api/pautas/bulk — { leads: [{ title, url, source?, language?, summary?, channel? }] }
 * Usado pela coleta automática (usuário logado ou Bearer CRON_SECRET).
 * Ignora links já cadastrados e a mesma notícia vinda de outro site nas últimas 72 h.
 */
export const leadsBulk: Endpoint = {
  path: '/pautas/bulk',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    const byCron = Boolean(secret && bearer === secret)
    if (!req.user && !byCron) return Response.json({ ok: false, error: 'Não autenticado' }, { status: 401 })
    const body = (await req.json!().catch(() => ({}))) as { leads?: any[] }
    const leads = (Array.isArray(body.leads) ? body.leads : []).filter((l) => l?.title && l?.url).slice(0, 200)
    if (!leads.length) return Response.json({ ok: true, created: 0, skipped: 0 })
    const existing = await req.payload.find({
      collection: 'leads',
      where: { url: { in: leads.map((l) => String(l.url)) } },
      limit: leads.length,
      pagination: false,
      depth: 0,
      select: { url: true },
      overrideAccess: true,
      req,
    })
    const seen = new Set(existing.docs.map((d) => d.url))
    const recent = await req.payload.find({
      collection: 'leads',
      where: { createdAt: { greater_than: new Date(Date.now() - 72 * 3600_000).toISOString() } },
      limit: 1000,
      pagination: false,
      depth: 0,
      select: { title: true },
      overrideAccess: true,
      req,
    })
    const stories = recent.docs.map((d: any) => titleWords(String(d.title ?? '')))
    let created = 0
    let sameNews = 0
    for (const l of leads) {
      if (seen.has(l.url)) continue
      seen.add(l.url)
      const words = titleWords(String(l.title))
      if (stories.some((s) => sameStory(s, words))) {
        sameNews++
        continue
      }
      stories.push(words)
      await req.payload.create({
        collection: 'leads',
        overrideAccess: true,
        req,
        data: {
          title: String(l.title).slice(0, 300),
          url: String(l.url),
          source: l.source,
          language: ['pt', 'en', 'ja'].includes(l.language) ? l.language : 'outro',
          summary: l.summary ? String(l.summary).slice(0, 1000) : undefined,
          channel: ['feed', 'muse', 'manual'].includes(l.channel) ? l.channel : 'feed',
          status: 'nova',
        },
      })
      created++
    }
    return Response.json({ ok: true, created, sameNews, skipped: leads.length - created })
  },
}
