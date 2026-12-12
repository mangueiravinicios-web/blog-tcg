import type { Endpoint } from 'payload'
import { hasRole } from '../lib/access'
import { processInbox } from '../lib/processInbox'

/**
 * POST /api/inbox/process — chamado a cada 5 min pela função agendada da Netlify
 * com `Authorization: Bearer <CRON_SECRET>` (ou por um admin logado).
 */
export const inboxProcess: Endpoint = {
  path: '/inbox/process',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    const authorized = (secret && bearer === secret) || hasRole(req, 'admin')
    if (!authorized) return Response.json({ ok: false, error: 'Não autorizado' }, { status: 401 })
    const result = await processInbox(req.payload)
    return Response.json({ ok: true, ...result })
  },
}
