/**
 * Coleta gratuita (sem IA): lê os feeds e joga as manchetes novas na fila de Pautas do painel.
 * O Duet (ou você) transforma as pautas em rascunhos.
 *   pnpm --filter agents collect
 * Variáveis: CMS_URL, CMS_AGENT_API_KEY
 */
import { appendFileSync } from 'fs'
import { readSource, type FeedItem } from './fetch'
import { SOURCES } from './sources'

const CMS = (process.env.CMS_URL ?? 'http://localhost:3001').replace(/\/$/, '')
const KEY = process.env.CMS_AGENT_API_KEY ?? ''
const maxAgeH = Number(process.argv.find((a) => a.startsWith('--max-age='))?.split('=')[1] ?? '36')

const out: string[] = ['## Coleta de pautas', '']
const log = (l: string) => (console.log(l), out.push(l))

const main = async () => {
  if (!KEY) throw new Error('CMS_AGENT_API_KEY não definida')
  const results = await Promise.allSettled(SOURCES.map((s) => readSource(s)))
  const items: FeedItem[] = []
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...r.value.items.slice(0, 20))
    else log(`- fonte indisponível: ${SOURCES[i].name} (${(r.reason as Error).message})`)
  })
  const cutoff = Date.now() - maxAgeH * 3600_000
  const fresh = items.filter((i) => !i.date || Number.isNaN(Date.parse(i.date)) || Date.parse(i.date) >= cutoff)
  const res = await fetch(`${CMS}/api/pautas/bulk`, {
    method: 'POST',
    headers: { Authorization: `users API-Key ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      leads: fresh.map((i) => ({
        title: i.title,
        url: i.url.replace(/[?#].*$/, ''),
        source: i.source.name,
        language: i.source.lang,
        summary: i.summary,
        channel: 'feed',
      })),
    }),
  })
  if (!res.ok) throw new Error(`painel respondeu ${res.status}: ${await res.text()}`)
  const r = (await res.json()) as { created: number; skipped: number }
  log(`- ${fresh.length} manchetes recentes · ${r.created} pautas novas · ${r.skipped} já estavam na fila`)
}

main()
  .catch((e) => {
    log(`- erro: ${(e as Error).message}`)
    process.exitCode = 1
  })
  .finally(() => process.env.GITHUB_STEP_SUMMARY && appendFileSync(process.env.GITHUB_STEP_SUMMARY, out.join('\n') + '\n'))
