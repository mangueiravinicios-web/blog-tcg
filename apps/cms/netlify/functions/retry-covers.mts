import type { Config } from '@netlify/functions'

// A cada 30 minutos, tenta de novo a imagem dos posts da fila que ficaram sem capa.
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const res = await fetch(`${base}/api/retry-covers`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  console.log('[retry-covers]', res.status, await res.text())
}

export const config: Config = { schedule: '*/30 * * * *' }
