import type { Endpoint } from 'payload'
import { hasRole } from '../lib/access'
import { shareDuePosts } from '../lib/socialShare'

/**
 * POST /api/social-share — envia ao Buffer os posts recém-publicados.
 * Chamado a cada 10 min pela função agendada da Netlify com `Authorization: Bearer <CRON_SECRET>`.
 */
export const socialShare: Endpoint = {
  path: '/social-share',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    const authorized = (secret && bearer === secret) || hasRole(req, 'admin')
    if (!authorized) return Response.json({ ok: false, error: 'Não autorizado' }, { status: 401 })
    try {
      return Response.json({ ok: true, ...(await shareDuePosts(req.payload)) })
    } catch (e) {
      req.payload.logger.error({ err: e, msg: '[redes] falhou' })
      return Response.json({ ok: false, error: (e as Error).message }, { status: 500 })
    }
  },
}
