import { resolveOfferLink } from './affiliate'
import { mediaUrl, type Lookups } from './cms'
import { cdn, srcsetFor } from './img'
import { brl, escapeHtml as e, formatDay } from './format'
import { internalHref, internalHrefAbsolute } from './links'

/**
 * Converte o JSON do editor (Lexical) em HTML semântico e em Markdown,
 * sem React e sem JavaScript no navegador.
 */

type Ctx = {
  lk: Lookups
  headings: { id: string; text: string; level: number }[]
  usedIds: Set<string>
  sponsored: boolean
  postPathFor: (doc: any) => string | undefined
}

const FORMAT = { bold: 1, italic: 2, strike: 4, underline: 8, code: 16, sub: 32, sup: 64 }

const slugId = (t: string, used: Set<string>) => {
  let base =
    t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'secao'
  let id = base
  let i = 2
  while (used.has(id)) id = `${base}-${i++}`
  used.add(id)
  return id
}

const textOf = (n: any): string => (typeof n?.text === 'string' ? n.text : (n?.children ?? []).map(textOf).join(''))

const relFor = (sponsored: boolean, external: boolean) =>
  [sponsored && 'sponsored', sponsored && 'nofollow', external && 'noopener'].filter(Boolean).join(' ')

// ——— Blocos ———

const AVAIL: Record<string, string> = { 'em-estoque': 'Em estoque', 'pre-venda': 'Pré-venda', esgotado: 'Esgotado' }
const RATING: Record<string, string> = { vale: 'Vale a pena', depende: 'Depende', 'nao-vale': 'Não vale', abusivo: 'Preço abusivo' }
const CALLOUT: Record<string, string> = { info: 'Informação', atencao: 'Atenção', rumor: 'Rumor', atualizacao: 'Atualização' }

const storeName = (id: any, ctx: Ctx) => (typeof id === 'object' ? id?.name : ctx.lk.stores.get(id)?.name) ?? 'Loja'

const offerAnchor = (item: any, ctx: Ctx, label: string) => {
  const link = resolveOfferLink(item, ctx.lk)
  if (!link) return ''
  if (link.sponsored) ctx.sponsored = true
  return `<a href="${e(link.href)}" target="_blank" rel="${relFor(link.sponsored, true)}">${label}</a>`
}

function renderBlock(f: any, ctx: Ctx): string {
  switch (f.blockType) {
    case 'priceTable': {
      // Caixa de compra: a oferta mais barata em destaque (com foto do anúncio, quando houver), as outras em lista
      const offers = [...(f.offers ?? [])].sort((a, b) => {
        const sa = a.availability === 'esgotado' ? 1 : 0
        const sb = b.availability === 'esgotado' ? 1 : 0
        return sa - sb || a.price - b.price
      })
      if (!offers.length) return ''
      const linkOf = (o: any) => {
        const id = typeof o.affiliateLink === 'object' ? o.affiliateLink?.id : o.affiliateLink
        return id ? ctx.lk.links.get(id) : undefined
      }
      const [best, ...rest] = offers
      const bestLink = linkOf(best)
      const bestStore = storeName(best.store, ctx)
      const photo = bestLink?.image
        ? `<img class="buy-photo" src="${e(cdn(bestLink.image, 240))}" alt="${e(bestLink.label || f.product || 'Foto do produto')}" width="120" height="120" loading="lazy" decoding="async">`
        : ''
      const bestBtn = offerAnchor(best, ctx, `Ver oferta no ${e(bestStore)} <span aria-hidden="true">→</span>`)
      const featured = `<div class="buy-best${photo ? ' has-photo' : ''}">${photo}<div class="buy-best-body"><span class="buy-badge">${best.availability === 'esgotado' ? 'Esgotado' : 'Menor preço'}</span><p class="buy-store">${e(bestStore)}</p><p class="buy-price">${brl(best.price)}${best.note ? ` <span class="note">${e(best.note)}</span>` : ''}</p>${best.availability && best.availability !== 'em-estoque' ? `<p class="buy-avail">${e(AVAIL[best.availability] ?? '')}</p>` : ''}${bestBtn ? bestBtn.replace('<a ', '<a class="buy-btn" ') : ''}</div></div>`
      const others = rest.length
        ? `<ul class="buy-others">${rest
            .map((o) => {
              const store = storeName(o.store, ctx)
              const link = offerAnchor(o, ctx, 'Ver oferta')
              return `<li${o.availability === 'esgotado' ? ' class="is-out"' : ''}><span class="buy-o-store">${e(store)}</span><span class="buy-o-price">${brl(o.price)}</span>${o.note ? `<span class="note">${e(o.note)}</span>` : ''}<span class="buy-o-avail">${e(AVAIL[o.availability] ?? '')}</span>${link ? `<span class="buy-o-link">${link}</span>` : ''}</li>`
            })
            .join('')}</ul>`
        : ''
      return `<section class="block buy-box" aria-label="Onde comprar"><header class="buy-head"><strong>Onde comprar</strong>${f.product ? `<span class="product">${e(f.product)}</span>` : ''}<span class="survey">Preços conferidos em <time datetime="${e(f.surveyDate)}">${formatDay(f.surveyDate)}</time></span></header>${featured}${others}${f.footnote ? `<p class="footnote">${e(f.footnote)}</p>` : ''}</section>`
    }
    case 'cardValue': {
      const cards = f.cards ?? []
      const complete = cards.length > 0 && cards.every((c: any) => typeof c.unitPrice === 'number')
      const total = cards.reduce((sum: number, c: any) => sum + (c.unitPrice ?? 0) * (c.qty ?? 1), 0)
      const hasMyp = cards.some((c: any) => typeof c.mypPrice === 'number')
      const money = (v: any, q = 1) => (typeof v === 'number' ? brl(v * q) : '—')
      const rows = cards
        .map((c: any) => `<tr><th scope="row">${c.qty > 1 ? `${c.qty}× ` : ''}${e(c.name)}</th><td class="num">${money(c.unitPrice, c.qty ?? 1)}</td>${hasMyp ? `<td class="num">${money(c.mypPrice, c.qty ?? 1)}</td>` : ''}</tr>`)
        .join('')
      const pad = hasMyp ? '<td></td>' : ''
      const foot = complete
        ? `<tfoot><tr><th scope="row">Só essas cartas</th><td class="num"><strong>${brl(total)}</strong></td>${pad}</tr>${typeof f.productPrice === 'number' ? `<tr><th scope="row">Produto fechado</th><td class="num">${brl(f.productPrice)}</td>${pad}</tr>` : ''}</tfoot>`
        : ''
      const pct = complete && f.productPrice ? Math.round((total / f.productPrice) * 100) : null
      const verdict = pct != null ? `<p class="value-verdict">As cartas avulsas somam <strong>${pct}%</strong> do preço do produto${pct >= 100 ? ': comprar fechado já compensa só por elas.' : '.'}</p>` : ''
      return `<figure class="block card-value"><figcaption><strong>${e(f.title || 'Vale mais fechado ou aberto?')}</strong><span class="survey">${e(f.priceSource || 'Liga Pokémon e MYP Cards')} · <time datetime="${e(f.surveyDate)}">${formatDay(f.surveyDate)}</time></span></figcaption>${verdict}<div class="table-scroll"><table><thead><tr><th scope="col">Carta (avulsa)</th><th scope="col" class="num">Liga Pokémon</th>${hasMyp ? '<th scope="col" class="num">MYP Cards</th>' : ''}</tr></thead><tbody>${rows}</tbody>${foot}</table></div>${f.note ? `<p class="footnote">${e(f.note)}</p>` : ''}</figure>`
    }
    case 'whereToBuy': {
      const items = (f.items ?? [])
        .map((it: any) => {
          const store = storeName(it.store, ctx)
          const a = offerAnchor(it, ctx, `${e(store)}${typeof it.price === 'number' ? ` <span class="price">${brl(it.price)}</span>` : ''}${it.note ? ` <span class="note">${e(it.note)}</span>` : ''}`)
          return `<li>${a || e(store)}</li>`
        })
        .join('')
      // Título fixo em todo post de produto; um título próprio do painel vira subtítulo
      const sub = f.title && !/^onde comprar$/i.test(f.title.trim()) ? ` <span class="product">${e(f.title)}</span>` : ''
      return `<aside class="block where-to-buy" aria-label="Onde comprar"><p class="wtb-title">Onde comprar${sub}</p><ul>${items}</ul></aside>`
    }
    case 'verdict':
      return `<section class="block verdict" aria-label="Veredito"><dl>${(f.items ?? [])
        .map(
          (it: any) =>
            `<div class="verdict-item rating-${e(it.rating)}"><dt><span class="audience">${e(it.audience)}</span><span class="rating">${e(RATING[it.rating] ?? it.rating)}</span></dt><dd>${e(it.text)}</dd></div>`,
        )
        .join('')}</dl></section>`
    case 'callout':
      return `<aside class="block callout callout-${e(f.kind)}"><p class="callout-label">${e(f.title || CALLOUT[f.kind] || '')}</p><p>${e(f.text)}</p></aside>`
    case 'topCut': {
      const rows = (f.rows ?? [])
        .map(
          (r: any) =>
            `<tr><td class="num">${e(r.placement)}</td><th scope="row">${e(r.player)}</th><td>${e(r.country ?? '')}</td><td>${r.url ? `<a href="${e(r.url)}" target="_blank" rel="noopener">${e(r.deck)}</a>` : e(r.deck)}</td></tr>`,
        )
        .join('')
      return `<figure class="block top-cut"><figcaption><strong>${e(f.title || 'Top 8')}</strong>${f.sourceUrl ? `<span class="survey"><a href="${e(f.sourceUrl)}" target="_blank" rel="noopener">fonte</a></span>` : ''}</figcaption><div class="table-scroll"><table><thead><tr><th scope="col" class="num">Pos.</th><th scope="col">Jogador(a)</th><th scope="col">País</th><th scope="col">Deck</th></tr></thead><tbody>${rows}</tbody></table></div></figure>`
    }
    case 'decklist': {
      const lines = String(f.list ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
      const groups: { title: string; cards: string[] }[] = []
      for (const l of lines) {
        const m = l.match(/^(Pok[ée]mon|Trainer|Treinador|Energy|Energia)\s*:?\s*(\d+)?/i)
        if (m && !/^\d/.test(l)) groups.push({ title: l.replace(/:\s*/, ' · '), cards: [] })
        else {
          if (!groups.length) groups.push({ title: 'Lista', cards: [] })
          groups[groups.length - 1].cards.push(l)
        }
      }
      const body = groups
        .map((g) => `<div class="deck-group"><p class="deck-group-title">${e(g.title)}</p><ul>${g.cards.map((c) => `<li>${e(c)}</li>`).join('')}</ul></div>`)
        .join('')
      const meta = [f.player, f.placement].filter(Boolean).map(e).join(' · ')
      return `<figure class="block decklist"><figcaption><strong>${e(f.name)}</strong>${meta ? ` · ${meta}` : ''}${f.sourceUrl ? `<span class="survey"><a href="${e(f.sourceUrl)}" target="_blank" rel="noopener">fonte</a></span>` : ''}</figcaption><details><summary>Ver lista completa</summary><div class="deck-groups">${body}</div><pre class="deck-export">${e(f.list)}</pre></details></figure>`
    }
    case 'youtube': {
      const id = String(f.url ?? '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/)?.[1]
      if (!id) return ''
      return `<figure class="block youtube"><a class="yt-lite" href="https://www.youtube.com/watch?v=${id}" data-yt="${id}" target="_blank" rel="noopener"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360"><span class="yt-play" aria-hidden="true"></span><span class="sr-only">Assistir: </span></a><figcaption>${e(f.title)}</figcaption></figure>`
    }
    default:
      return ''
  }
}

// ——— Nós ———

function renderChildren(n: any, ctx: Ctx) {
  return (n?.children ?? []).map((c: any) => renderNode(c, ctx)).join('')
}

function renderText(n: any) {
  let t = e(n.text)
  const f = n.format ?? 0
  if (f & FORMAT.code) t = `<code>${t}</code>`
  if (f & FORMAT.bold) t = `<strong>${t}</strong>`
  if (f & FORMAT.italic) t = `<em>${t}</em>`
  if (f & FORMAT.strike) t = `<s>${t}</s>`
  if (f & FORMAT.underline) t = `<u>${t}</u>`
  if (f & FORMAT.sub) t = `<sub>${t}</sub>`
  if (f & FORMAT.sup) t = `<sup>${t}</sup>`
  return t
}

function linkHref(n: any, ctx: Ctx) {
  const fields = n.fields ?? {}
  if (fields.linkType === 'internal') return ctx.postPathFor(fields.doc) ?? '#'
  return internalHref(fields.url ?? n.url ?? '#')
}

function renderNode(n: any, ctx: Ctx): string {
  switch (n?.type) {
    case 'root':
      return renderChildren(n, ctx)
    case 'text':
      return renderText(n)
    case 'linebreak':
      return '<br>'
    case 'tab':
      return ' '
    case 'paragraph': {
      const inner = renderChildren(n, ctx)
      if (!inner.trim()) return ''
      if (/^\[.*\]$/.test(textOf(n).trim())) return '' // dicas de template "[…]" não vão ao ar
      return `<p>${inner}</p>`
    }
    case 'heading': {
      const t = textOf(n)
      const id = slugId(t, ctx.usedIds)
      const level = Number(String(n.tag).slice(1)) || 2
      if (level <= 3) ctx.headings.push({ id, text: t, level })
      return `<${n.tag} id="${id}">${renderChildren(n, ctx)}</${n.tag}>`
    }
    case 'quote':
      return `<blockquote>${renderChildren(n, ctx)}</blockquote>`
    case 'list': {
      const tag = n.listType === 'number' ? 'ol' : 'ul'
      return `<${tag}>${renderChildren(n, ctx)}</${tag}>`
    }
    case 'listitem':
      return `<li>${renderChildren(n, ctx)}</li>`
    case 'link':
    case 'autolink': {
      const href = linkHref(n, ctx)
      const external = /^https?:/.test(href)
      const rels: string[] = n.fields?.rel ?? []
      const sponsored = rels.includes('sponsored')
      if (sponsored) ctx.sponsored = true
      const rel = [...new Set([...rels, ...(external ? ['noopener'] : [])])].join(' ')
      return `<a href="${e(href)}"${n.fields?.newTab || external ? ' target="_blank"' : ''}${rel ? ` rel="${rel}"` : ''}>${renderChildren(n, ctx)}</a>`
    }
    case 'horizontalrule':
      return '<hr>'
    case 'upload': {
      const m = n.value
      if (!m || typeof m !== 'object') return ''
      return figure(m, n.fields?.caption)
    }
    case 'block':
      return renderBlock(n.fields ?? {}, ctx)
    default:
      return renderChildren(n, ctx)
  }
}

export function figure(m: any, caption?: string | null, opts: { eager?: boolean; sizes?: string } = {}) {
  // Maior versão disponível → a CDN gera 400/800/1200 px em WebP
  // Nunca a versão og (recortada 1200×630): carta e caixa em pé apareciam cortadas
  const big = [m.sizes?.wide, m.sizes?.content, m.sizes?.card].find((s: any) => s?.url && s?.width) ?? { url: m.url, width: m.width }
  const full = mediaUrl(big.url) ?? ''
  const srcset = srcsetFor(full, big.width)
  const src = cdn(full, Math.min(800, big.width ?? 800))
  const credit = m.credit
    ? `<span class="credit">${m.creditUrl ? `<a href="${e(m.creditUrl)}" target="_blank" rel="noopener">${e(m.credit)}</a>` : e(m.credit)}</span>`
    : ''
  // Imagem de carta sem legenda própria: a legenda nomeia a carta (o alt vem como "Carta Nome (SET 77)")
  if (!caption && typeof m.alt === 'string' && /^Carta\s/.test(m.alt)) caption = m.alt.replace(/^Carta\s+/, '')
  const cap = caption || credit ? `<figcaption>${caption ? `<span class="caption">${e(caption)}</span>` : ''}${credit}</figcaption>` : ''
  // Foto em pé (caixa de produto, carta): mostra inteira, numa moldura, sem ocupar a tela toda
  const portrait = m.width && m.height && m.height > m.width * 1.05
  const sizes = opts.sizes ?? (portrait ? '(min-width: 760px) 360px, 80vw' : '(min-width: 760px) 720px, 100vw')
  return `<figure class="media${portrait ? ' media-portrait' : ''}"><img src="${e(src)}"${srcset ? ` srcset="${e(srcset)}" sizes="${sizes}"` : ''} alt="${e(m.alt)}" width="${m.width ?? ''}" height="${m.height ?? ''}" ${opts.eager ? 'fetchpriority="high" decoding="async"' : 'loading="lazy" decoding="async"'}>${cap}</figure>`
}

export function renderRichText(value: any, lk: Lookups, postPathFor: Ctx['postPathFor'] = () => undefined) {
  const ctx: Ctx = { lk, headings: [], usedIds: new Set(), sponsored: false, postPathFor }
  const html = value?.root ? renderNode(value.root, ctx) : ''
  return { html, headings: ctx.headings, hasSponsored: ctx.sponsored }
}

// ——— Markdown (para /…/post.md e llms-full.txt) ———

function mdChildren(n: any, lk: Lookups): string {
  return (n?.children ?? []).map((c: any) => toMd(c, lk)).join('')
}
function toMd(n: any, lk: Lookups, depth = 0): string {
  switch (n?.type) {
    case 'root':
      return (n.children ?? []).map((c: any) => toMd(c, lk)).filter(Boolean).join('\n\n')
    case 'text': {
      let t = n.text as string
      if (n.format & FORMAT.code) t = '`' + t + '`'
      if (n.format & FORMAT.bold) t = `**${t}**`
      if (n.format & FORMAT.italic) t = `*${t}*`
      return t
    }
    case 'linebreak':
      return '  \n'
    case 'paragraph': {
      const t = mdChildren(n, lk)
      return /^\[.*\]$/.test(t.trim()) ? '' : t
    }
    case 'heading':
      return `${'#'.repeat(Number(String(n.tag).slice(1)) || 2)} ${mdChildren(n, lk)}`
    case 'quote':
      return `> ${mdChildren(n, lk)}`
    case 'list':
      return (n.children ?? [])
        .map((li: any, i: number) => {
          const nested = (li.children ?? []).filter((c: any) => c.type === 'list')
          const own = (li.children ?? []).filter((c: any) => c.type !== 'list').map((c: any) => toMd(c, lk)).join('')
          const bullet = n.listType === 'number' ? `${i + 1}.` : '-'
          return `${'  '.repeat(depth)}${bullet} ${own}${nested.map((l: any) => '\n' + toMd(l, lk, depth + 1)).join('')}`
        })
        .join('\n')
    case 'link':
    case 'autolink':
      return `[${mdChildren(n, lk)}](${n.fields?.url ? internalHrefAbsolute(n.fields.url) : ''})`
    case 'horizontalrule':
      return '---'
    case 'upload':
      return n.value?.alt ? `![${n.value.alt}](${mediaUrl(n.value?.url)})` : ''
    case 'block': {
      const f = n.fields ?? {}
      const store = (id: any) => (typeof id === 'object' ? id?.name : lk.stores.get(id)?.name) ?? 'Loja'
      if (f.blockType === 'priceTable')
        return [
          `**Onde comprar**${f.product ? ` — ${f.product}` : ''} (pesquisa em ${formatDay(f.surveyDate)})`,
          '',
          '| Loja | Preço | Obs. |',
          '|---|---|---|',
          ...[...(f.offers ?? [])].sort((a, b) => a.price - b.price).map((o: any) => `| ${store(o.store)} | ${brl(o.price)} | ${[o.note, AVAIL[o.availability]].filter(Boolean).join(', ')} |`),
        ].join('\n')
      if (f.blockType === 'cardValue')
        return [`**${f.title || 'Vale mais fechado ou aberto?'}** (${f.priceSource || 'Liga Pokémon'}, ${formatDay(f.surveyDate)})`, '', '| Carta | Preço |', '|---|---|', ...(f.cards ?? []).map((c: any) => `| ${c.qty > 1 ? c.qty + '× ' : ''}${c.name} | ${typeof c.unitPrice === 'number' ? brl(c.unitPrice * (c.qty ?? 1)) : 'a pesquisar'} |`), f.productPrice ? `| Produto fechado | ${brl(f.productPrice)} |` : ''].filter(Boolean).join('\n')
      if (f.blockType === 'verdict') return (f.items ?? []).map((it: any) => `**Veredito para ${it.audience}: ${RATING[it.rating]}.** ${it.text}`).join('\n\n')
      if (f.blockType === 'callout') return `> **${f.title || CALLOUT[f.kind]}:** ${f.text}`
      if (f.blockType === 'topCut')
        return [`**${f.title}**`, '', '| Pos. | Jogador(a) | Deck |', '|---|---|---|', ...(f.rows ?? []).map((r: any) => `| ${r.placement} | ${r.player} | ${r.deck} |`)].join('\n')
      if (f.blockType === 'decklist') return `**${f.name}**\n\n\`\`\`\n${f.list}\n\`\`\``
      if (f.blockType === 'whereToBuy') return `**Onde comprar:** ${(f.items ?? []).map((it: any) => store(it.store) + (it.price ? ` (${brl(it.price)})` : '')).join(', ')}`
      if (f.blockType === 'youtube') return `[Vídeo: ${f.title}](${f.url})`
      return ''
    }
    default:
      return mdChildren(n, lk)
  }
}

export const richTextToMarkdown = (value: any, lk: Lookups) => (value?.root ? toMd(value.root, lk).replace(/\n{3,}/g, '\n\n').trim() : '')

export const plainText = (value: any) => (value?.root?.children ?? []).map(textOf).join(' ')
