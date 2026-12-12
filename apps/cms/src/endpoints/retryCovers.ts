import type { Endpoint } from 'payload'
import { hasRole } from '../lib/access'
import { retryMissingCovers } from '../lib/retryCovers'

/** POST /api/retry-covers — nova busca de imagem para posts da fila sem capa (função agendada, Bearer CRON_SECRET). */
export const retryCovers: Endpoint = {
  path: '/retry-covers',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (!((secret && bearer === secret) || hasRole(req, 'admin'))) return Response.json({ ok: false, error: 'Não autorizado' }, { status: 401 })
    return Response.json({ ok: true, ...(await retryMissingCovers(req.payload)) })
  },
}
