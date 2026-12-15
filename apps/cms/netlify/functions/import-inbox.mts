import type { Config } from '@netlify/functions'
import { pendingWork } from '../lib/hasWork'
import { ensureTelegramWebhook } from '../lib/telegramWebhook'

// A cada 5 minutos: importa a Caixa do Duet e publica os agendados cuja hora chegou.
// Antes, uma consulta rápida no banco: sem trabalho, o painel nem é acordado.
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const [work] = await Promise.all([pendingWork(), ensureTelegramWebhook()])
  const call = async (path: string) => {
    const res = await fetch(`${base}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } })
    console.log(`[tick] ${path}`, res.status, await res.text())
  }
  if (!work || work.inbox > 0) await call('/api/inbox/process')
  if (!work || work.due > 0) await call('/api/publish-due')
  if (work && !work.inbox && !work.due) console.log('[tick] nada a fazer')
}

export const config: Config = { schedule: '*/15 * * * *' }
