import type { Endpoint } from 'payload'
import { hasRole } from '../lib/access'
import { publishDuePosts } from '../lib/publishDue'

/**
 * POST /api/publish-due — chamado a cada 5 min pela função agendada da Netlify
 * (ou qualquer cron) com `Authorization: Bearer <CRON_SECRET>`.
 */
export const publishDue: Endpoint = {
  path: '/publish-due',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    const authorized = (secret && bearer === secret) || hasRole(req, 'admin')
    if (!authorized) return Response.json({ ok: false, error: 'Não autorizado' }, { status: 401 })
    const result = await publishDuePosts(req.payload)
    return Response.json({ ok: true, ...result })
  },
}
