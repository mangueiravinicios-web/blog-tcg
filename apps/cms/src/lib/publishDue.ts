import type { Payload } from 'payload'

/** Publica os posts "Agendados" cuja hora chegou. Retorna os títulos publicados. */
export const publishDuePosts = async (payload: Payload) => {
  const due = await payload.find({
    collection: 'posts',
    draft: true,
    depth: 0,
    limit: 50,
    pagination: false,
    overrideAccess: true,
    where: {
      and: [{ editorialStatus: { equals: 'agendado' } }, { scheduledFor: { less_than_equal: new Date().toISOString() } }],
    },
  })
  const published: string[] = []
  const errors: { title: string; error: string }[] = []
  for (const draft of due.docs) {
    try {
      // Publica exatamente a última versão (rascunho) aprovada
      const { id, createdAt, updatedAt, ...data } = draft as any
      await payload.update({
        collection: 'posts',
        id,
        draft: false,
        overrideAccess: true,
        context: { internalPublish: true },
        data: { ...data, _status: 'published' },
      })
      published.push(draft.title as string)
    } catch (e) {
      errors.push({ title: draft.title as string, error: (e as Error).message })
      payload.logger.error({ err: e, msg: `[agendamento] falha ao publicar ${draft.id}` })
    }
  }
  if (published.length) payload.logger.info(`[agendamento] publicados: ${published.join(' | ')}`)
  return { published, errors }
}
