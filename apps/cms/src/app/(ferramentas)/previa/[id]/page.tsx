import config from '@payload-config'
import { convertLexicalToHTML } from '@payloadcms/richtext-lexical/html'
import { getPayload } from 'payload'
import { checkPreview } from '@/lib/telegram'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const brl = (n: unknown) => (typeof n === 'number' ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '')
const box = (title: string, inner: string) =>
  `<div style="border:1px solid #e3e1dc;border-radius:10px;padding:12px 14px;margin:18px 0;background:#fff"><strong>${esc(title)}</strong>${inner}</div>`

/** Prévia do post como texto corrido, para revisar pelo celular (link assinado do Telegram, expira em 48 h). */
export default async function Previa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params
  const sp = await searchParams
  if (!checkPreview(id, sp.e ?? '', sp.t ?? '')) {
    return <p className="err">Este link de prévia expirou ou é inválido. Peça outro no Telegram com /fila.</p>
  }
  const payload = await getPayload({ config })
  const post = (await payload.findByID({ collection: 'posts', id, draft: true, depth: 1, overrideAccess: true }).catch(() => null)) as any
  if (!post) return <p className="err">Post não encontrado.</p>

  const html = post.content
    ? convertLexicalToHTML({
        data: post.content,
        converters: ({ defaultConverters }) => ({
          ...defaultConverters,
          // Imagem no corpo (cartas): igual ao site, com legenda
          upload: ({ node }: any) => {
            const m = typeof node.value === 'object' ? node.value : null
            const src = m?.sizes?.card?.url ?? m?.sizes?.content?.url ?? m?.url
            if (!src) return '<p class="err">[imagem sem arquivo]</p>'
            const cap = node.fields?.caption ?? m?.alt ?? ''
            return `<figure style="margin:16px auto;max-width:360px"><img src="${esc(src)}" alt="${esc(m?.alt ?? '')}" style="width:100%;border-radius:10px" />${cap ? `<figcaption class="sub">${esc(cap)}</figcaption>` : ''}</figure>`
          },
          blocks: {
            callout: ({ node }: any) => box(node.fields.title ?? 'Destaque', `<p>${esc(node.fields.text)}</p>`),
            priceTable: ({ node }: any) =>
              box(
                node.fields.title ?? 'Preços',
                `<ul>${(node.fields.offers ?? []).map((o: any) => `<li>${esc(typeof o.store === 'object' ? o.store?.name : o.store)}: ${brl(o.price)} ${esc(o.note ?? '')}</li>`).join('')}</ul>`,
              ),
            whereToBuy: ({ node }: any) =>
              box(node.fields.title ?? 'Onde comprar', `<ul>${(node.fields.items ?? []).map((o: any) => `<li>${esc(typeof o.store === 'object' ? o.store?.name : o.store)} ${brl(o.price)}</li>`).join('')}</ul>`),
            cardValue: ({ node }: any) =>
              box(node.fields.title ?? 'Vale mais fechado ou aberto?', `<ul>${(node.fields.cards ?? []).map((c: any) => `<li>${esc(c.qty ?? 1)}× ${esc(c.name)} ${brl(c.unitPrice)}</li>`).join('')}</ul>`),
            verdict: ({ node }: any) =>
              box('Veredito', `<ul>${(node.fields.items ?? []).map((v: any) => `<li><b>${esc(v.audience)}</b> (${esc(v.rating)}): ${esc(v.text)}</li>`).join('')}</ul>`),
            topCut: ({ node }: any) =>
              box(node.fields.title ?? 'Top 8', `<ol>${(node.fields.rows ?? []).map((r: any) => `<li>${esc(r.player)} — ${esc(r.deck)}</li>`).join('')}</ol>`),
            decklist: ({ node }: any) => box('Lista do deck', `<p>${esc(node.fields.title ?? '')}</p>`),
            youtube: ({ node }: any) => box('Vídeo', `<p>${esc(node.fields.url ?? '')}</p>`),
          },
        }),
      })
    : ''
  const hero = post.heroImage && typeof post.heroImage === 'object' ? post.heroImage : null
  const heroUrl = hero?.sizes?.content?.url ?? hero?.url

  return (
    <article style={{ fontSize: 17 }}>
      <p className="sub">
        Prévia · status: <strong>{post.editorialStatus}</strong> · post #{post.id}
      </p>
      <h1 style={{ fontSize: '1.7rem', lineHeight: 1.2 }}>{post.title}</h1>
      {post.dek && <p style={{ color: '#555', fontSize: '1.1rem' }}>{post.dek}</p>}
      {heroUrl ? (
        <figure style={{ margin: '16px 0' }}>
          <img src={heroUrl} alt={hero.alt ?? ''} style={{ width: '100%', borderRadius: 10 }} />
          {hero.credit && <figcaption className="sub">{hero.credit}</figcaption>}
        </figure>
      ) : (
        <p className="err">Sem imagem de capa.</p>
      )}
      <div dangerouslySetInnerHTML={{ __html: html }} />
      {post.sources?.length > 0 && (
        <p className="sub" style={{ marginTop: 24 }}>
          Fontes: {post.sources.map((s: any) => s.name).filter(Boolean).join(', ')}
        </p>
      )}
      {post.agentNotes && (
        <div className="err" style={{ whiteSpace: 'pre-wrap', marginTop: 16 }}>
          <strong>Notas para o revisor</strong>
          {'\n'}
          {post.agentNotes}
        </div>
      )}
    </article>
  )
}
