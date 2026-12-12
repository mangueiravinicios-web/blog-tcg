import type { Config } from '@netlify/functions'

// A cada 5 minutos, transforma em posts "Em revisão" os rascunhos que o Duet deixou na Caixa (tabela blog.agent_inbox).
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const res = await fetch(`${base}/api/inbox/process`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  console.log('[import-inbox]', res.status, await res.text())
}

export const config: Config = { schedule: '*/5 * * * *' }
