/**
 * Textos de divulgação por rede, gerados a partir do post.
 * Ficam editáveis no painel (aba "Redes sociais") antes da publicação.
 */

export type SocialSource = {
  title: string
  dek?: string | null
  isRumor?: boolean | null
  content?: any
  url: string
  tagNames?: string[]
}

const X_LIMIT = 280
const X_URL_WEIGHT = 23
const THREADS_LIMIT = 500
const IG_LIMIT = 2100 // margem sobre os 2.196 do Instagram (quebras de linha contam 2)

const BASE_HASHTAGS = ['#PokemonTCG', '#PokémonTCG', '#TCGPokemon', '#PokemonTCGBrasil']

/** Peso de um texto no X: emojis contam 2 (aproximação suficiente para não estourar). */
const xWeight = (s: string) => [...s].reduce((n, ch) => n + ((ch.codePointAt(0) ?? 0) > 0xffff ? 2 : 1), 0)

const clip = (s: string, max: number, weigh: (s: string) => number = (t) => t.length) => {
  if (weigh(s) <= max) return s
  const words = s.split(' ')
  let out = ''
  for (const w of words) {
    const next = out ? `${out} ${w}` : w
    if (weigh(`${next}…`) > max) break
    out = next
  }
  return `${out.replace(/[,.;:—–-]+$/, '')}…`
}

/** Primeiro bloco "Destaque" (callout) do corpo, se houver. */
export const highlightOf = (content: any): string | null => {
  const walk = (nodes: any[]): string | null => {
    for (const n of nodes ?? []) {
      if (n?.type === 'block' && n.fields?.blockType === 'callout' && n.fields?.text) return String(n.fields.text).trim()
      if (n?.children) {
        const found = walk(n.children)
        if (found) return found
      }
    }
    return null
  }
  return walk(content?.root?.children ?? [])
}

const hashtag = (name: string) => {
  const clean = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('')
  return clean.length >= 3 ? `#${clean}` : null
}

export const buildSocialTexts = (src: SocialSource) => {
  const title = (src.isRumor ? `Rumor | ${src.title}` : src.title).trim()
  const dek = (src.dek ?? '').trim()
  const highlight = highlightOf(src.content)
  const hook = highlight || dek

  // X: título + gancho + link (o link sempre pesa 23)
  const xFixed = xWeight(title) + 4 + X_URL_WEIGHT
  const xHook = hook ? clip(hook, X_LIMIT - xFixed, xWeight) : ''
  const x = [title, xHook, src.url].filter(Boolean).join('\n\n')

  // Threads: título + linha fina + destaque + link
  const thParts = [title, dek, highlight && highlight !== dek ? highlight : ''].filter(Boolean)
  let threads = [...thParts, src.url].join('\n\n')
  if (threads.length > THREADS_LIMIT) {
    const room = THREADS_LIMIT - title.length - src.url.length - 4
    threads = [title, clip(hook, room), src.url].join('\n\n')
  }

  // Instagram: sem link clicável na legenda → "link na bio" + hashtags
  const tags = [...BASE_HASHTAGS, ...(src.tagNames ?? []).map(hashtag).filter((t): t is string => Boolean(t))]
  const hashtags = [...new Set(tags)].slice(0, 10).join(' ')
  const igBody = [title, dek, highlight && highlight !== dek ? `⚡ ${highlight}` : '', 'Matéria completa no link da bio.']
    .filter(Boolean)
    .join('\n\n')
  const instagram = clip(`${igBody}\n\n${hashtags}`, IG_LIMIT)

  return { x, threads, instagram }
}
