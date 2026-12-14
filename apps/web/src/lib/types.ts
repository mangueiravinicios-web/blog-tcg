// Tipos mínimos do que o site consome da API do Payload (depth=2).
export type Media = {
  id: number | string
  alt: string
  credit?: string | null
  creditUrl?: string | null
  url?: string | null
  width?: number | null
  height?: number | null
  sizes?: Record<string, { url?: string | null; width?: number | null; height?: number | null } | undefined>
}
export type Category = { id: number; name: string; slug: string; description: string; order?: number; showInNav?: boolean }
export type Tag = { id: number; name: string; slug: string; kind?: string; description?: string | null }
export type Store = { id: number; name: string; website?: string | null; kind?: string }
export type AffiliateLink = {
  id: number
  name: string
  slug: string
  url: string
  store?: Store | number | null
  label?: string | null
  image?: string | null
  price?: number | null
  checkedAt?: string | null
  kind?: 'produto' | 'booster' | 'blister' | 'colecao' | 'baralho' | 'acessorio' | null
  recommend?: boolean | null
}
export type Author = {
  id: number
  name: string
  slug: string
  jobTitle?: string | null
  bio?: string | null
  avatar?: Media | null
  links?: { label: string; url: string }[] | null
}
export type Source = { name: string; url?: string | null; language?: string | null }
export type Faq = { question: string; answer: string }
export type Meta = { title?: string | null; description?: string | null; image?: Media | null; noindex?: boolean | null }

export type Post = {
  id: number
  title: string
  slug: string
  dek: string
  format: string
  category: Category
  tags?: Tag[] | null
  authors?: Author[] | null
  heroImage?: Media | null
  content?: any
  sources?: Source[] | null
  faq?: Faq[] | null
  dataAsOf?: string | null
  isRumor?: boolean | null
  evergreen?: boolean | null
  featured?: boolean | null
  publishedAt: string
  contentUpdatedAt?: string | null
  updatedAt: string
  meta?: Meta | null
}
export type Page = { id: number; title: string; slug: string; summary: string; content: any; showInFooter?: boolean; updatedAt: string; meta?: Meta | null }

export type SiteSettings = {
  siteName: string
  tagline?: string | null
  description: string
  siteUrl: string
  logo?: Media | null
  defaultOgImage?: Media | null
  accentColor?: string | null
  accentColorDark?: string | null
  foundingYear?: number | null
  contactEmail?: string | null
  socials?: { network: string; url: string }[] | null
  gaMeasurementId?: string | null
  searchConsoleToken?: string | null
  bingVerification?: string | null
  adsenseClient?: string | null
}
export type Affiliates = { disclosure: string; amazonTag?: string | null; rules?: { domain: string; param: string; value: string }[] | null }
export type Redirect = { from: string; to: { type: 'reference' | 'custom'; url?: string | null; reference?: { relationTo: string; value: any } | null } }
