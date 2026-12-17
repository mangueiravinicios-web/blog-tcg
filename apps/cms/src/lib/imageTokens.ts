import { createHash } from 'node:crypto'

/**
 * Imagens no corpo do post, uma por linha (quantas forem precisas, num envio só):
 *
 *   [[carta: MEG 77]]                          carta do TCG físico (código + número, ou o nome em inglês)
 *   [[carta: ASR TG17]]                        número com letras (Trainer Gallery, Galarian Gallery…)
 *   [[carta-pocket: B1 102]]                   carta do Pokémon TCG Pocket (imagem da Limitless)
 *   [[carta-pocket: B1 102 | Mega Altaria ex]] com o nome da carta para alt e legenda
 *   [[carta-pocket: B2 116 | Lugia ex | https://…/116.jpg]]  coleção que a Limitless ainda não tem
 *   [[imagem: https://…/foto.jpg | legenda | crédito | link do crédito]]  qualquer imagem por link
 *   ![legenda](https://…/foto.jpg "crédito")    o mesmo, em markdown padrão
 *
 * Cada linha vira um marcador IMGTOKEN{n}X num parágrafo próprio; o importador troca o marcador
 * pela imagem já gravada na Biblioteca de mídia.
 */

export type ImageRef =
  | { kind: 'carta'; ref: string; url?: string; name?: string }
  | { kind: 'pocket'; set: string; num: string; name?: string; url?: string }
  | { kind: 'url'; url: string; caption?: string; credit?: string; creditUrl?: string }

export const TOKEN_RE = /IMGTOKEN\d+X/g

const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim())

/** Código de coleção do Pocket (A1, A4a, B1a, P-A) + número. Mantém maiúsculas e minúsculas. */
export const parsePocketRef = (s: string) => {
  const m = s.trim().match(/^([A-Za-z][A-Za-z0-9]{0,4}(?:-[A-Za-z0-9]{1,3})?)[\s#_]+0*(\d{1,3})$/)
  return m ? { set: m[1], num: m[2] } : null
}

const parseLine = (inner: string, kind: 'carta' | 'carta-pocket' | 'imagem'): ImageRef | null => {
  const parts = inner.split('|').map((p) => p.trim())
  if (kind === 'imagem') {
    const url = parts.find(isUrl)
    if (!url) return null
    const rest = parts.filter((p) => p !== url)
    return { kind: 'url', url, caption: rest[0] || undefined, credit: rest[1] || undefined, creditUrl: rest.find((p, i) => i > 1 && isUrl(p)) ?? (rest[2] && isUrl(rest[2]) ? rest[2] : undefined) }
  }
  const url = parts.slice(1).find(isUrl)
  const name = parts.slice(1).find((p) => p && !isUrl(p))
  if (kind === 'carta-pocket') {
    const ref = parsePocketRef(parts[0])
    if (!ref) return null
    return { kind: 'pocket', ...ref, name, url }
  }
  if (!parts[0]) return null
  return { kind: 'carta', ref: parts[0], name, url }
}

/**
 * Troca cada linha de imagem por um marcador num parágrafo próprio (linhas em branco em volta,
 * para não grudar em lista ou parágrafo vizinho). Linhas que não dão para ler ficam em `invalid`.
 */
export function tokenizeImages(markdown: string): { md: string; tokens: Record<string, ImageRef>; invalid: string[] } {
  const tokens: Record<string, ImageRef> = {}
  const invalid: string[] = []
  let n = 0
  let inFence = false
  const out: string[] = []
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
    if (inFence) {
      out.push(line)
      continue
    }
    let ref: ImageRef | null | undefined
    const bracket = line.match(/^[ \t]*\[\[[ \t]*(carta-pocket|carta|imagem)[ \t]*:[ \t]*([^\]\n]+?)[ \t]*\]\][ \t]*$/i)
    const md = !bracket && line.match(/^[ \t]*!\[([^\]\n]*)\]\((https?:\/\/[^\s)]+)(?:[ \t]+"([^"\n]*)")?\)[ \t]*$/i)
    if (bracket) ref = parseLine(bracket[2], bracket[1].toLowerCase() as any)
    else if (md) ref = { kind: 'url', url: md[2], caption: md[1].trim() || undefined, credit: md[3]?.trim() || undefined }
    else {
      out.push(line)
      continue
    }
    if (!ref) {
      invalid.push(line.trim())
      continue
    }
    const t = `IMGTOKEN${++n}X`
    tokens[t] = ref
    out.push('', t, '')
  }
  return { md: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), tokens, invalid }
}

/** Identidade da imagem: o mesmo pedido reaproveita a mídia já gravada (outro envio, outra rodada). */
export const imageKey = (ref: ImageRef) =>
  ref.kind === 'url'
    ? `url|${ref.url}`
    : ref.kind === 'pocket'
      ? `pocket|${ref.set}|${Number(ref.num)}|${ref.url ?? ''}`
      : `carta|${ref.ref.toLowerCase().replace(/\s+/g, ' ')}|${ref.url ?? ''}`

/** Prefixo do nome do arquivo na Biblioteca de mídia (a busca por ele acha a mídia já baixada). */
export const cachePrefix = (ref: ImageRef) => `img-${createHash('sha1').update(imageKey(ref)).digest('hex').slice(0, 16)}`

/** Rótulo curto para avisos ("carta-pocket B1 102", "imagem https://…"). */
export const refLabel = (ref: ImageRef) =>
  ref.kind === 'url' ? `imagem ${ref.url}` : ref.kind === 'pocket' ? `carta-pocket ${ref.set} ${ref.num}` : `carta ${ref.ref}`

/**
 * Alt e legenda das cartas (mesmo texto na primeira vez e quando a mídia é reaproveitada).
 * Físico: "Carta X, da coleção Y, nº N" / "X · Y, nº N". Pocket: "Carta X do Pokémon TCG Pocket (B1 102)" / "X · Pokémon TCG Pocket (B1 102)".
 */
export const pocketText = (name: string | undefined, set: string, num: string | number) => {
  const code = `${set} ${Number(num)}`
  return name
    ? { alt: `Carta ${name} do Pokémon TCG Pocket (${code})`, caption: `${name} · Pokémon TCG Pocket (${code})` }
    : { alt: `Carta do Pokémon TCG Pocket (${code})`, caption: `Pokémon TCG Pocket (${code})` }
}

/** Legenda a partir do alt que o próprio importador gravou (mídia reaproveitada). */
export const captionFromAlt = (alt: string) => {
  const pocket = alt.match(/^Carta (.+) do Pokémon TCG Pocket \((.+)\)$/)
  if (pocket) return `${pocket[1]} · Pokémon TCG Pocket (${pocket[2]})`
  const card = alt.match(/^Carta (.+), da coleção (.+)$/)
  if (card) return `${card[1]} · ${card[2]}`
  return alt.replace(/^Carta (do Pokémon TCG Pocket )?/, '').replace(/^\((.+)\)$/, '$1')
}
