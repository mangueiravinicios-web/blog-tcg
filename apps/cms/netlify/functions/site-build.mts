import type { Config } from '@netlify/functions'
import pg from 'pg'

// Dias úteis às 18h de Brasília (21h UTC): UM deploy de produção do site com tudo o que mudou
// desde o último dia útil. Sem mudança, não faz build (deploy de produção = 15 créditos).
export default async () => {
  const hook = process.env.WEB_BUILD_HOOK_URL
  const url = process.env.DATABASE_URL
  if (!hook || !url) return console.log('[site-build] WEB_BUILD_HOOK_URL ou DATABASE_URL ausente')
  const hours = new Date().getUTCDay() === 1 ? 72 : 24 // segunda cobre o fim de semana
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000, ssl: { rejectUnauthorized: false } })
  let changed = 1
  try {
    await client.connect()
    const tables = ['posts', 'pages', 'categories', 'tags', 'affiliate_links', 'affiliates', 'redirects', 'site_settings', 'stores']
    const q = tables.map((t) => `(select count(*) from blog.${t} where updated_at > now() - interval '${hours} hours')`).join(' + ')
    const { rows } = await client.query(`select (${q})::int as n`)
    changed = rows[0].n
  } catch (err) {
    console.log('[site-build] consulta falhou, fazendo o build por segurança:', (err as Error).message)
  } finally {
    await client.end().catch(() => {})
  }
  if (!changed) return console.log(`[site-build] nada mudou nas últimas ${hours} h: sem build`)
  const res = await fetch(`${hook}?trigger_title=${encodeURIComponent(`Build diário (${changed} alterações)`)}`, { method: 'POST' })
  console.log('[site-build]', res.status, `${changed} alterações nas últimas ${hours} h`)
}

export const config: Config = { schedule: '0 21 * * 1-5' }
