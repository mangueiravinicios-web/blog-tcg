import type { Endpoint } from 'payload'
import { hasRole } from '../lib/access'
import { checkWebhookSecret, ensureWebhook, handleUpdate, sendDigest } from '../lib/telegram'

/** POST /api/telegram/webhook — chamadas do Telegram (botões e respostas do dono). */
export const telegramWebhook: Endpoint = {
  path: '/telegram/webhook',
  method: 'post',
  handler: async (req) => {
    if (!checkWebhookSecret(req.headers.get('x-telegram-bot-api-secret-token'))) {
      return Response.json({ ok: false }, { status: 401 })
    }
    try {
      const update = await req.json!()
      await handleUpdate(req.payload, update)
    } catch (err) {
      req.payload.logger.error({ err, msg: '[telegram] falha ao tratar atualização' })
    }
    // Sempre 200: senão o Telegram reenvia a mesma atualização várias vezes
    return Response.json({ ok: true })
  },
}

/** POST /api/telegram/digest — resumo das 20h (função agendada, Bearer CRON_SECRET) e religa o webhook se preciso. */
export const telegramDigest: Endpoint = {
  path: '/telegram/digest',
  method: 'post',
  handler: async (req) => {
    const secret = process.env.CRON_SECRET
    const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (!((secret && bearer === secret) || hasRole(req, 'admin'))) return Response.json({ ok: false }, { status: 401 })
    await ensureWebhook(req.payload)
    const url = new URL(req.url ?? 'http://x')
    if (url.searchParams.get('so') === 'webhook') return Response.json({ ok: true })
    return Response.json({ ok: true, ...(await sendDigest(req.payload)) })
  },
}
