import type { Lookups } from './cms'

export type ResolvedLink = { href: string; sponsored: boolean }

/** Aplica tags de afiliado globais (Amazon + regras por domínio) a uma URL. */
export const applyAffiliateParams = (raw: string, aff: Lookups['affiliates']): ResolvedLink => {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return { href: raw, sponsored: false }
  }
  let sponsored = false
  if (aff.amazonTag && /(^|\.)amazon\.com\.br$/.test(url.hostname)) {
    if (!url.searchParams.has('tag')) url.searchParams.set('tag', aff.amazonTag)
    sponsored = true
  }
  for (const r of aff.rules ?? []) {
    if (url.hostname.includes(r.domain)) {
      url.searchParams.set(r.param, r.value)
      sponsored = true
    }
  }
  return { href: url.toString(), sponsored }
}

/** Resolve o link de uma oferta: link de afiliado cadastrado (/ir/slug) ou URL direta. */
export const resolveOfferLink = (
  item: { affiliateLink?: any; url?: string | null },
  lk: Lookups,
): ResolvedLink | null => {
  const id = typeof item.affiliateLink === 'object' ? item.affiliateLink?.id : item.affiliateLink
  const link = id ? lk.links.get(id) : undefined
  if (link) return { href: `/ir/${link.slug}`, sponsored: true }
  if (item.url) return applyAffiliateParams(item.url, lk.affiliates)
  return null
}
