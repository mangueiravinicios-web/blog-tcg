import type { Config } from '@netlify/functions'

// A cada 10 minutos, envia ao Buffer (X, Threads, Instagram) os posts recém-publicados.
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const res = await fetch(`${base}/api/social-share`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  console.log('[share-social]', res.status, await res.text())
}

export const config: Config = { schedule: '*/10 * * * *' }
