import type { Endpoint } from 'payload'
import { importPost, type ImportInput, type ImportResult } from '../lib/importPost'
import { parseMarkdownFile } from '../lib/parseMarkdownFile'

const MAX_PER_REQUEST = 25

/**
 * POST /api/import
 * Autenticação: header `Authorization: users API-Key <chave>` (usuário com papel "Agente de IA").
 * Corpo: JSON de um post, `{ "posts": [...] }`, ou um arquivo .md cru (Content-Type: text/markdown).
 * Todo post entra como rascunho "Em revisão" — nada é publicado sem aprovação.
 */
export const importDrafts: Endpoint = {
  path: '/import',
  method: 'post',
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ ok: false, error: 'Não autenticado. Envie Authorization: users API-Key <chave>.' }, { status: 401 })
    }
    const type = req.headers.get('content-type') ?? ''
    let inputs: ImportInput[] = []
    try {
      if (type.includes('text/markdown') || type.includes('text/plain')) {
        const raw = await req.text!()
        inputs = [parseMarkdownFile(raw)]
      } else {
        const body = await req.json!()
        inputs = Array.isArray(body?.posts) ? body.posts : Array.isArray(body) ? body : [body]
        inputs = inputs.map((i: any) => (typeof i?.file === 'string' ? parseMarkdownFile(i.file) : i))
      }
    } catch {
      return Response.json({ ok: false, error: 'Corpo inválido (JSON ou markdown esperado).' }, { status: 400 })
    }
    if (inputs.length === 0) return Response.json({ ok: false, error: 'Nenhum post enviado.' }, { status: 400 })
    if (inputs.length > MAX_PER_REQUEST) {
      return Response.json({ ok: false, error: `Máximo de ${MAX_PER_REQUEST} posts por chamada.` }, { status: 413 })
    }

    const results: ImportResult[] = []
    for (const input of inputs) {
      try {
        results.push(await importPost(req.payload, req, input, 'agente'))
      } catch (e) {
        req.payload.logger.error({ err: e, msg: '[import] falha' })
        results.push({ ok: false, error: (e as Error).message, input: input?.title })
      }
    }
    const allOk = results.every((r) => r.ok)
    return Response.json({ ok: allOk, results }, { status: allOk ? 201 : 207 })
  },
}

/**
 * POST /api/import/check — { externalIds: string[] } → { existing: string[] }
 * Os agentes perguntam antes de gastar tokens reescrevendo uma pauta já importada.
 */
export const importCheck: Endpoint = {
  path: '/import/check',
  method: 'post',
  handler: async (req) => {
    if (!req.user) return Response.json({ ok: false, error: 'Não autenticado' }, { status: 401 })
    const body = (await req.json!().catch(() => ({}))) as { externalIds?: unknown }
    const ids = Array.isArray(body.externalIds) ? body.externalIds.filter((x): x is string => typeof x === 'string').slice(0, 500) : []
    if (!ids.length) return Response.json({ existing: [] })
    const found = await req.payload.find({
      collection: 'posts',
      where: { externalId: { in: ids } },
      draft: true,
      depth: 0,
      limit: ids.length,
      pagination: false,
      select: { externalId: true },
      req,
    })
    return Response.json({ existing: found.docs.map((d) => d.externalId).filter(Boolean) })
  },
}
