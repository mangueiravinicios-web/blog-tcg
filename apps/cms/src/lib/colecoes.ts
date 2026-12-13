import type { Payload } from 'payload'

/**
 * Nomes oficiais das coleções em português (tabela blog.colecoes, atualizada todo dia pela Limitless
 * e corrigível à mão: linhas com source = 'manual' não são sobrescritas).
 */
export type Colecao = { code: string; name_en: string; name_pt: string | null }

let cache: { at: number; rows: Colecao[] } | null = null

export const loadColecoes = async (payload: Payload): Promise<Colecao[]> => {
  if (cache && Date.now() - cache.at < 10 * 60_000) return cache.rows
  try {
    const pool = (payload.db as any).pool
    const { rows } = await pool.query('select code, name_en, name_pt from blog.colecoes where name_pt is not null')
    cache = { at: Date.now(), rows }
    return rows
  } catch (err) {
    payload.logger.warn({ err, msg: '[colecoes] não consegui ler a tabela' })
    return cache?.rows ?? []
  }
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Troca nomes de coleção em inglês pelo nome brasileiro. A 1ª vez vira "Nome PT (Nome EN)",
 * as seguintes só "Nome PT". Não mexe em links nem em nomes curtos/genéricos (ex.: "151").
 * Devolve o texto e a lista de trocas, para avisar o revisor.
 */
export const localizeSetNames = (md: string, rows: Colecao[], withOriginal = true) => {
  const changed: string[] = []
  let out = md
  const list = rows
    .filter((r) => r.name_pt && r.name_en !== r.name_pt && r.name_en.length >= 5 && !/^\d+$/.test(r.name_en))
    .sort((a, b) => b.name_en.length - a.name_en.length)
  for (const r of list) {
    // fora de URLs e do que já está entre parênteses logo após o nome PT
    const re = new RegExp(`(?<![\\w/(-])${esc(r.name_en)}(?![\\w/-])`, 'g')
    let first = withOriginal && !out.includes(r.name_pt!)
    let hit = false
    out = out.replace(re, (m, offset: number, whole: string) => {
      // dentro de link markdown: ](...)
      const before = whole.slice(Math.max(0, offset - 300), offset)
      if (/\]\([^)]*$/.test(before)) return m
      hit = true
      if (first) {
        first = false
        return `${r.name_pt} (${r.name_en})`
      }
      return r.name_pt!
    })
    if (hit) changed.push(`${r.name_en} → ${r.name_pt}`)
  }
  return { markdown: out, changed }
}
