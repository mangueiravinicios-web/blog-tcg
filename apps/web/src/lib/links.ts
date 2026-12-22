/**
 * Links internos digitados no editor sem barra final (/guias/x) passavam pelo 301 da
 * edge function barra-final, e o Google listava esses endereços como "Página com
 * redirecionamento". Aqui o link já sai no endereço final: caminho relativo e com barra.
 */
const SITE_ORIGIN = /^https?:\/\/(?:www\.)?nocautetcg\.com\.br(?=[/?#]|$)/i

/** Caminho do próprio site? Adiciona a barra final (fora arquivos, /ir/ e âncoras). */
const withSlash = (path: string) => {
  const m = path.match(/^([^?#]*)(.*)$/)!
  let [, p, rest] = m
  if (!p) p = '/'
  const last = p.split('/').pop() ?? ''
  if (p.endsWith('/') || last.includes('.') || p.startsWith('/ir/')) return p + rest
  return `${p}/${rest}`
}

/** HTML: link do próprio domínio vira caminho relativo; caminho interno ganha barra final. */
export const internalHref = (href: string) => {
  if (!href) return href
  const rel = href.replace(SITE_ORIGIN, '')
  if (rel !== href) return withSlash(rel || '/')
  if (href.startsWith('/') && !href.startsWith('//')) return withSlash(href)
  return href
}

/** Markdown (.md, llms-full.txt): mantém o endereço absoluto, só acerta a barra final. */
export const internalHrefAbsolute = (href: string, origin = 'https://nocautetcg.com.br') => {
  const fixed = internalHref(href)
  return fixed.startsWith('/') && !fixed.startsWith('//') ? origin + fixed : fixed
}
