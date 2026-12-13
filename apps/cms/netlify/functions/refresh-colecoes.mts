import type { Config } from '@netlify/functions'
import { parseHTML } from 'linkedom'
import pg from 'pg'

// Todo dia: atualiza blog.colecoes (código, nome em inglês e em português) com a lista da Limitless.
// Linhas com source = 'manual' (corrigidas à mão) nunca são sobrescritas.
const UA = 'Mozilla/5.0 (compatible; BlogTCGBot/1.0; +https://github.com/mangueiravinicios-web/blog-tcg)'

const readSets = async (url: string, prefix: string) => {
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12_000) })
  if (!res.ok) throw new Error(`${res.status} em ${url}`)
  const { document } = parseHTML(await res.text())
  const out = new Map<string, string>()
  const re = new RegExp(`^(?:https://limitlesstcg\\.com)?/cards/${prefix}([A-Z0-9]{2,4})/?$`)
  for (const a of document.querySelectorAll('a[href]')) {
    const m = (a.getAttribute('href') ?? '').match(re)
    const name = (a.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (m && name.length > 2 && !/^\d+$/.test(name) && !out.has(m[1])) out.set(m[1], name)
  }
  return out
}

export default async () => {
  const url = process.env.DATABASE_URL
  if (!url) return console.log('[colecoes] sem DATABASE_URL')
  const [en, pt] = await Promise.all([readSets('https://limitlesstcg.com/cards', ''), readSets('https://limitlesstcg.com/cards/pt', 'pt/')])
  const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } })
  await client.connect()
  let n = 0
  try {
    for (const [code, nameEn] of en) {
      const namePt = pt.get(code)
      const r = await client.query(
        `insert into blog.colecoes (code, name_en, name_pt, source, updated_at) values ($1, $2, $3, 'limitless', now())
         on conflict (code) do update set name_en = excluded.name_en,
           name_pt = coalesce(excluded.name_pt, blog.colecoes.name_pt), updated_at = now()
         where blog.colecoes.source <> 'manual'`,
        [code, nameEn, namePt && namePt !== nameEn ? namePt : null],
      )
      n += r.rowCount ?? 0
    }
  } finally {
    await client.end()
  }
  console.log(`[colecoes] ${en.size} coleções lidas (${pt.size} em português), ${n} inseridas/atualizadas`)
}

export const config: Config = { schedule: '17 9 * * *' }
