import { createLocalReq, type Payload } from 'payload'
import { importPost } from './importPost'
import { parseMarkdownFile } from './parseMarkdownFile'

const AGENT_EMAIL = process.env.INBOX_AGENT_EMAIL || 'duet@agentes.local'

/**
 * Importa os rascunhos "pendente" da Caixa do Duet, um a um, como o /colar faz.
 * Roda como o usuário do Duet (papel "Agente de IA"): o post entra sempre "Em revisão", nunca publicado.
 */
export const processInbox = async (payload: Payload) => {
  const pending = await payload.find({
    collection: 'agent-inbox',
    where: { status: { equals: 'pendente' } },
    sort: 'createdAt',
    limit: 10,
    depth: 0,
    overrideAccess: true,
  })
  if (!pending.docs.length) return { imported: 0, errors: 0 }

  const agents = await payload.find({
    collection: 'users',
    where: { email: { equals: AGENT_EMAIL } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const agent = agents.docs[0]
  if (!agent) throw new Error(`Usuário do agente não encontrado: ${AGENT_EMAIL}`)
  const req = await createLocalReq({ user: { ...agent, collection: 'users' } as any }, payload)

  let imported = 0
  let errors = 0
  for (const item of pending.docs as any[]) {
    let title: string | undefined
    try {
      const input = parseMarkdownFile(String(item.markdown ?? ''))
      title = input.title
      const res = await importPost(payload, req, input, 'agente')
      if (!res.ok) throw new Error(res.error)
      if (item.lead) {
        await payload
          .update({ collection: 'leads', id: item.lead, overrideAccess: true, data: { status: 'rascunho', post: res.id } as any })
          .catch((err) => payload.logger.warn({ err, msg: `[caixa] pauta ${item.lead} não atualizada` }))
      }
      await payload.update({
        collection: 'agent-inbox',
        id: item.id,
        overrideAccess: true,
        data: { status: 'importado', title, post: res.id, result: res.status === 'duplicate' ? 'Já existia (mesmo post).' : ['Rascunho criado.', res.imageWarning].filter(Boolean).join(' ') } as any,
      })
      imported++
    } catch (e) {
      errors++
      await payload.update({
        collection: 'agent-inbox',
        id: item.id,
        overrideAccess: true,
        data: { status: 'erro', title, result: (e as Error).message.slice(0, 2000) } as any,
      })
    }
  }
  return { imported, errors }
}
