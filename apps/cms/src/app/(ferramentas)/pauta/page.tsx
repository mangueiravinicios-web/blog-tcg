import { redirect } from 'next/navigation'
import { requireUser } from '../session'

export const dynamic = 'force-dynamic'

async function enviar(formData: FormData) {
  'use server'
  const { payload, req } = await requireUser('/pauta')
  const get = (k: string) => String(formData.get(k) ?? '').trim()
  try {
    const url = new URL(get('url')).toString()
    const dup = await payload.find({ collection: 'leads', where: { url: { equals: url } }, limit: 1, depth: 0, req })
    if (dup.docs[0]) redirect('/pauta?dup=1')
    await payload.create({
      collection: 'leads',
      req,
      data: {
        title: get('title') || url,
        url,
        source: get('source') || undefined,
        summary: get('summary') || undefined,
        language: (get('language') || 'outro') as any,
        channel: (get('channel') || 'manual') as any,
        priority: (get('priority') || '2') as any,
        isRumor: formData.get('isRumor') === 'on',
        status: 'nova',
      },
    })
  } catch (e) {
    if ((e as any)?.digest?.startsWith?.('NEXT_REDIRECT')) throw e
    redirect(`/pauta?erro=${encodeURIComponent((e as Error).message)}`)
  }
  redirect('/pauta?ok=1')
}

export default async function Pauta({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/pauta')
  const sp = await searchParams
  return (
    <>
      <h1>Enviar pauta</h1>
      <p className="sub">Um link que pode virar notícia. Vai para a fila de pautas do Duet.</p>
      {sp.ok && <p className="ok">Pauta registrada.</p>}
      {sp.dup && <p className="err">Este link já está na fila.</p>}
      {sp.erro && <p className="err">Erro: {sp.erro}</p>}
      <form action={enviar}>
        <label htmlFor="url">Link *</label>
        <input id="url" name="url" type="url" required />
        <label htmlFor="title">Manchete</label>
        <input id="title" name="title" />
        <label htmlFor="source">Fonte (perfil, canal, site)</label>
        <input id="source" name="source" />
        <label htmlFor="summary">Por que importa</label>
        <input id="summary" name="summary" />
        <label htmlFor="language">Idioma</label>
        <select id="language" name="language" defaultValue="en">
          <option value="pt">Português</option>
          <option value="en">Inglês</option>
          <option value="ja">Japonês</option>
          <option value="outro">Outro</option>
        </select>
        <label htmlFor="channel">Quem está enviando</label>
        <select id="channel" name="channel" defaultValue="muse">
          <option value="muse">Muse</option>
          <option value="manual">Eu (manual)</option>
        </select>
        <label htmlFor="priority">Prioridade</label>
        <select id="priority" name="priority" defaultValue="2">
          <option value="3">Alta (notícia quente/oficial)</option>
          <option value="2">Normal</option>
          <option value="1">Baixa</option>
        </select>
        <label>
          <input type="checkbox" name="isRumor" style={{ width: 'auto', marginRight: 8 }} />
          Parece rumor ou vazamento
        </label>
        <button type="submit">Enviar pauta</button>
      </form>
    </>
  )
}
