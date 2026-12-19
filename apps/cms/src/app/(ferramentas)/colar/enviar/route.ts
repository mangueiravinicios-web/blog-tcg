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

  // Resposta em streaming: manda um sinal a cada 5 s enquanto as imagens são processadas
  // (sem isso, post com muitas cartas dava "Inactivity Timeout" e o agente não sabia se gravou)
  const enc = new TextEncoder()
  const lead = String(form.get('lead') ?? '')
  const stream = new ReadableStream({
    async start(controller) {
      controller.enqueue(enc.encode('<!doctype html><meta charset="utf-8"><title>Enviando…</title><p style="font:16px system-ui">Processando o post e as imagens das cartas… não feche esta página.</p>' + ' '.repeat(1024)))
      const tick = setInterval(() => controller.enqueue(enc.encode('<!-- . -->\n')), 5000)
      let url: URL
      try {
        const out = await submitDraft(payload, req, {
          markdown: String(form.get('md') ?? ''),
          leadId: lead,
          photo,
          imageUrl: String(form.get('fotoUrl') ?? ''),
          imageAlt: String(form.get('fotoAlt') ?? ''),
          imageCredit: String(form.get('fotoCredito') ?? ''),
        })
        url = new URL('/colar', request.url)
        const q: Record<string, string | undefined> = out.ok
          ? { ok: out.status, id: String(out.id), titulo: out.title, aviso: out.notice, imagem: out.imageWarning }
          : { erro: out.error, lead: lead || undefined }
        for (const [k, v] of Object.entries(q)) if (v) url.searchParams.set(k, v)
      } catch (err) {
        url = new URL('/colar', request.url)
        url.searchParams.set('erro', `Falha no processamento: ${(err as Error).message}`.slice(0, 300))
      }
      clearInterval(tick)
      const href = url.pathname + url.search
      controller.enqueue(enc.encode(`<meta http-equiv="refresh" content="0;url=${href.replace(/"/g, '&quot;')}"><p><a href="${href.replace(/"/g, '&quot;')}">Ver o resultado</a></p>`))
      controller.close()
    },
  })
  return new Response(stream, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } })
}
