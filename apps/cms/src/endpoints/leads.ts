import type { Endpoint } from 'payload'

/**
 * POST /api/pautas/bulk — { leads: [{ title, url, source?, language?, summary?, channel? }] }
 * Usado pela coleta automática. Ignora links já cadastrados.
 */
export const leadsBulk: Endpoint = {
  path: '/pautas/bulk',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return Response.json({ ok: false, error: 'Não autenticado' }, { status: 401 })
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
      req,
    })
    const seen = new Set(existing.docs.map((d) => d.url))
    let created = 0
    for (const l of leads) {
      if (seen.has(l.url)) continue
      seen.add(l.url)
      await req.payload.create({
        collection: 'leads',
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
    return Response.json({ ok: true, created, skipped: leads.length - created })
  },
}
