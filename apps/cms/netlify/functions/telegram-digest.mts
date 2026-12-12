import type { Config } from '@netlify/functions'

// Todo dia às 20h de Brasília (23h UTC): resumo da revisão no Telegram.
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const res = await fetch(`${base}/api/telegram/digest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  console.log('[telegram-digest]', res.status, await res.text())
}

export const config: Config = { schedule: '0 23 * * *' }
