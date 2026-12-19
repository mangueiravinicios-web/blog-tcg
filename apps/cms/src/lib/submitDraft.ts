import type { Payload, PayloadRequest } from 'payload'
import { COVER_MAX, COVER_TYPES, importPost, saveCoverMedia, setPostCover } from './importPost'
import { parseMarkdownFile } from './parseMarkdownFile'
import { notifyReview } from './telegram'

export type DraftSubmission = {
  markdown: string
  leadId?: string | number | null
  /** Foto enviada como arquivo (tem prioridade sobre qualquer link) */
  photo?: { data: Buffer; mimetype: string; name: string } | null
  /** Link de imagem digitado fora do cabeçalho (formulário do /colar) */
  imageUrl?: string
  imageAlt?: string
  imageCredit?: string
  /** Hora-limite (ms) para baixar as imagens do texto (a Caixa usa o tempo da rodada). Sem isso, espera todas. */
  deadline?: number
}

export type DraftOutcome =
  | { ok: true; status: 'created' | 'updated' | 'duplicate'; id: string | number; title: string; imageWarning?: string; notice?: string }
  | { ok: false; error: string; retryLater?: boolean }

/**
 * Caminho único para um rascunho de agente (/colar e Caixa do Duet):
 * importa como "Em revisão", põe a capa (arquivo ou link) e liga a pauta ao post.
 * Mandar de novo com a mesma pauta atualiza o mesmo post, enquanto ele estiver em rascunho ou revisão.
 */
export const submitDraft = async (payload: Payload, req: PayloadRequest, sub: DraftSubmission): Promise<DraftOutcome> => {
  try {
    const input = parseMarkdownFile(sub.markdown.replace(/\r\n?/g, '\n'))
    if (sub.imageUrl?.trim()) {
      input.heroImageUrl = sub.imageUrl.trim()
      if (sub.imageAlt?.trim()) input.heroImageAlt = sub.imageAlt.trim()
      if (sub.imageCredit?.trim()) input.heroImageCredit = sub.imageCredit.trim()
    }

    const photo = sub.photo && sub.photo.data.length > 0 ? sub.photo : null
    if (photo) {
      if (!COVER_TYPES.includes(photo.mimetype)) return { ok: false, error: 'O arquivo de imagem precisa ser JPG, PNG ou WebP.' }
      if (photo.data.length > COVER_MAX) return { ok: false, error: 'A imagem passa de 5 MB. Reduza a foto e envie de novo.' }
    }

    // Pauta já virou post? Então este envio atualiza aquele post.
    let lead: any = null
    const leadId = sub.leadId ? String(sub.leadId).trim() : ''
    if (leadId) {
      lead = await payload.findByID({ collection: 'leads', id: leadId, depth: 0, overrideAccess: true }).catch(() => null)
      if (!lead) return { ok: false, error: `Pauta ${leadId} não encontrada.` }
    }
    const postId = lead?.post ? (typeof lead.post === 'object' ? lead.post.id : lead.post) : undefined

    // Sem prazo (o /colar responde em streaming e espera todas as imagens); a Caixa passa o prazo da rodada
    const res = await importPost(payload, req, input, 'agente', { skipCover: Boolean(photo), postId, deadline: sub.deadline })
    if (!res.ok) return { ok: false, error: res.error, retryLater: res.retryLater }

    if (photo && res.status !== 'duplicate') {
      const mediaId = await saveCoverMedia(payload, req, {
        ...photo,
        alt: sub.imageAlt?.trim() || input.title,
        credit: sub.imageCredit?.trim() || undefined,
      })
      await setPostCover(payload, req, res.id, mediaId)
      // O aviso do Telegram ficou para depois da capa (o import pulou o aviso)
      const post = await payload.findByID({ collection: 'posts', id: res.id, draft: true, depth: 0, overrideAccess: true })
      await notifyReview(payload, post, res.status === 'created' ? 'novo' : 'atualizado')
    }

    if (lead) {
      await payload
        .update({ collection: 'leads', id: lead.id, overrideAccess: true, data: { status: 'rascunho', post: res.id } as any })
        .catch((err) => payload.logger.warn({ err, msg: `[rascunho] pauta ${lead.id} não atualizada` }))
    }
    return { ok: true, status: res.status, id: res.id, title: input.title, imageWarning: res.imageWarning, notice: res.notice }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

export const outcomeText = (o: DraftOutcome) => {
  if (!o.ok) return o.retryLater ? o.error : `Erro: ${o.error}`
  const head = o.status === 'created' ? 'Rascunho criado' : o.status === 'updated' ? 'Rascunho atualizado' : 'Nada alterado'
  return [`${head} (post ${o.id}).`, o.notice, o.imageWarning].filter(Boolean).join(' ')
}
