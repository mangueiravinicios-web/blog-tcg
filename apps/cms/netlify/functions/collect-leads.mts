import type { Config } from '@netlify/functions'
import { collectHeadlines } from '../../src/lib/collect/run'

// A cada 2 h, todos os dias: lê as fontes e joga as manchetes novas na fila de Pautas.
// (Substitui a coleta agendada do GitHub Actions, que não estava disparando.)
export default async () => {
  const base = process.env.CMS_PUBLIC_URL ?? process.env.URL
  const { leads, report } = await collectHeadlines()
  let created = 0
  let sameNews = 0
  // Em lotes, para cada chamada ao painel terminar rápido
  for (let i = 0; i < leads.length; i += 15) {
    const res = await fetch(`${base}/api/pautas/bulk`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.CRON_SECRET}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ leads: leads.slice(i, i + 15) }),
    })
    const r = (await res.json().catch(() => ({}))) as { created?: number; sameNews?: number }
    created += r.created ?? 0
    sameNews += r.sameNews ?? 0
  }
  console.log(`[collect] ${leads.length} manchetes · ${created} pautas novas · ${sameNews} repetidas de outro site`)
  for (const line of report) console.log(`[collect] ${line}`)
}

export const config: Config = { schedule: '23 */2 * * *' }
