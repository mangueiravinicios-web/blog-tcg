import { createHmac } from 'crypto'
import dns from 'dns'

// Na AWS a rota IPv6 até o Telegram às vezes não responde ("fetch failed" após ~10 s): prefere IPv4.
dns.setDefaultResultOrder('ipv4first')

/**
 * Garante que o robô do Telegram manda as mensagens para o painel.
 * Roda na rotina de 5 min (1 chamada barata ao Telegram); só reconfigura se o endereço mudou.
 * Mesmo segredo que o painel confere em src/lib/telegram.ts (webhookSecret).
 */
export const ensureTelegramWebhook = async () => {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const base = (process.env.CMS_PUBLIC_URL ?? process.env.URL ?? '').replace(/\/$/, '')
  if (!token || !base) return
  const api = (m: string, body: unknown) =>
    fetch(`https://api.telegram.org/bot${token}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json() as Promise<any>)
  const url = `${base}/api/telegram/webhook`
  try {
    const info = await api('getWebhookInfo', {})
    if (info?.result?.url === url) return console.log('[telegram] webhook ok')
    const secret = createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update('telegram-webhook').digest('base64url').slice(0, 32)
    const set = await api('setWebhook', { url, secret_token: secret, allowed_updates: ['message', 'callback_query'] })
    await api('setMyCommands', { commands: [{ command: 'fila', description: 'Posts esperando revisão' }, { command: 'ajuda', description: 'Como funciona' }] })
    console.log('[telegram] webhook configurado:', JSON.stringify(set))
  } catch (err) {
    console.log('[telegram] não consegui configurar o webhook:', (err as Error).message)
  }
}
