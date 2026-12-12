import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'
import { submitDraft } from '@/lib/submitDraft'

export const dynamic = 'force-dynamic'

/**
 * POST /colar/enviar — recebe o formulário do /colar (multipart) e volta para /colar com o resultado na URL.
 * Rota comum (não "server action"): funciona sem JavaScript e o retorno é sempre um redirecionamento 303.
 */
export async function POST(request: Request) {
  const back = (q: Record<string, string | undefined>) => {
    const url = new URL('/colar', request.url)
    for (const [k, v] of Object.entries(q)) if (v) url.searchParams.set(k, v)
    return Response.redirect(url, 303)
  }

  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return Response.redirect(new URL('/entrar?back=%2Fcolar', request.url), 303)
  const req = await createLocalReq({ user }, payload)

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return back({ erro: 'O envio chegou incompleto. Se mandou foto, ela pode passar de 5 MB.' })
  }
  const foto = form.get('foto')
  const photo =
    foto instanceof File && foto.size > 0
      ? { data: Buffer.from(await foto.arrayBuffer()), mimetype: foto.type, name: foto.name || 'capa.jpg' }
      : null

  const out = await submitDraft(payload, req, {
    markdown: String(form.get('md') ?? ''),
    leadId: String(form.get('lead') ?? ''),
    photo,
    imageUrl: String(form.get('fotoUrl') ?? ''),
    imageAlt: String(form.get('fotoAlt') ?? ''),
    imageCredit: String(form.get('fotoCredito') ?? ''),
  })
  if (!out.ok) return back({ erro: out.error, lead: String(form.get('lead') ?? '') || undefined })
  return back({ ok: out.status, id: String(out.id), titulo: out.title, aviso: out.notice, imagem: out.imageWarning })
}
