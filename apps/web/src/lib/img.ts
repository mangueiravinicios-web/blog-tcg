/**
 * Imagens responsivas pela Netlify Image CDN: a mesma foto do Supabase em 400/800/1200 px, WebP,
 * com cache na borda. Só no build da Netlify (CONTEXT definido); fora dela usa a URL original.
 */
const ON_NETLIFY = Boolean(process.env.NETLIFY || process.env.CONTEXT)
export const WIDTHS = [400, 800, 1200]

export const cdn = (src: string, w: number, q = 72) =>
  ON_NETLIFY && /^https?:/.test(src) ? `/.netlify/images?url=${encodeURIComponent(src)}&w=${w}&fm=webp&q=${q}` : src

/** srcset 400/800/1200w limitado à largura real da imagem. */
export const srcsetFor = (src: string, natural?: number | null) => {
  if (!ON_NETLIFY || !/^https?:/.test(src)) return undefined
  const ws = WIDTHS.filter((w) => !natural || w <= natural)
  if (natural && !ws.includes(natural) && natural < 1200) ws.push(natural)
  return (ws.length ? ws : [natural ?? 1200]).map((w) => `${cdn(src, w)} ${w}w`).join(', ')
}
