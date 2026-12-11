import type { Config } from '@netlify/functions'

// A cada 5 minutos, publica os posts "Agendados" cuja hora chegou.
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const res = await fetch(`${base}/api/publish-due`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  console.log('[publish-due]', res.status, await res.text())
}

export const config: Config = { schedule: '*/5 * * * *' }
