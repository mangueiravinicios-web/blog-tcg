import { createLocalReq, type Payload } from 'payload'
import { outcomeText, submitDraft } from './submitDraft'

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
    const out = await submitDraft(payload, req, { markdown: String(item.markdown ?? ''), leadId: item.lead ?? null })
    await payload.update({
      collection: 'agent-inbox',
      id: item.id,
      overrideAccess: true,
      data: {
        status: out.ok ? 'importado' : 'erro',
        title: out.ok ? out.title : undefined,
        post: out.ok ? out.id : undefined,
        result: outcomeText(out).slice(0, 2000),
      } as any,
    })
    if (out.ok) imported++
    else errors++
  }
  return { imported, errors }
}
