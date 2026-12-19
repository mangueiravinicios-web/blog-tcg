import type { Config } from '@netlify/functions'
import { pendingWork } from '../lib/hasWork'

// A cada 10 minutos, envia ao Buffer (X, Threads, Instagram) os posts recém-publicados.
// Sem a chave do Buffer ou sem post publicado nas últimas 48 h, não acorda o painel.
export default async () => {
  if (!process.env.SOCIAL_AUTO_CHANNELS?.trim()) return console.log('[share-social] divulgação automática desligada (SOCIAL_AUTO_CHANNELS vazio)')
  if (!process.env.BUFFER_API_KEY) return console.log('[share-social] BUFFER_API_KEY não configurada')
  const work = await pendingWork()
  if (work && work.share === 0) return console.log('[share-social] nada a divulgar')
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const res = await fetch(`${base}/api/social-share`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  console.log('[share-social]', res.status, await res.text())
}

export const config: Config = { schedule: '*/20 * * * *' }
