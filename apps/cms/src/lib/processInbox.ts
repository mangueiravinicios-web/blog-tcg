import { createLocalReq, type Payload } from 'payload'
import { sql } from '@payloadcms/db-postgres'
import { outcomeText, submitDraft } from './submitDraft'

const AGENT_EMAIL = process.env.INBOX_AGENT_EMAIL || 'duet@agentes.local'
/** Tempo de cada rodada para baixar imagens; o que faltar continua na próxima rodada */
const RUN_BUDGET_MS = Number(process.env.INBOX_IMAGE_BUDGET_MS || 18_000)
const CLAIM = 'Processando…'

/**
 * Reserva o envio para esta rodada (uma linha só no banco, atômica).
 * Duas rodadas ao mesmo tempo nunca importam o mesmo envio (era isso que gerava post e aviso em dobro).
 * Uma reserva com mais de 10 minutos é de uma rodada que caiu, e pode ser retomada.
 */
const claim = async (payload: Payload, id: number) => {
  const db = (payload.db as any).drizzle
  const res = await db.execute(sql`
    update blog.agent_inbox set result = ${CLAIM}, updated_at = now()
    where id = ${id} and status = 'pendente'
      and (result is null or result <> ${CLAIM} or updated_at < now() - interval '10 minutes')
    returning id`)
  const rows = res?.rows ?? res
  return Array.isArray(rows) && rows.length > 0
}

/**
 * Importa os rascunhos "pendente" da Caixa do Duet, um a um, como o /colar faz.
 * Roda como o usuário do Duet (papel "Agente de IA"): o post entra sempre "Em revisão", nunca publicado.
 */
export const processInbox = async (payload: Payload) => {
  const pending = await payload.find({
    collection: 'agent-inbox',
    where: { status: { equals: 'pendente' } },
    sort: 'createdAt',
    limit: 50,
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

  // Mesmo rascunho enviado várias vezes (mesmo externalId ou mesma pauta): importa só o mais recente
  const keyOf = (item: any) => String(item.markdown ?? '').match(/^externalId:\s*"?([^"\n]+)"?/m)?.[1] ?? (item.lead ? `lead-${item.lead}` : `id-${item.id}`)
  const latest = new Map<string, number>()
  for (const item of pending.docs as any[]) latest.set(keyOf(item), item.id)

  let imported = 0
  let errors = 0
  let waiting = 0
  const runEnds = Date.now() + RUN_BUDGET_MS
  for (const item of pending.docs as any[]) {
    if (latest.get(keyOf(item)) !== item.id) {
      await payload.update({ collection: 'agent-inbox', id: item.id, overrideAccess: true, data: { status: 'erro', result: 'Duplicado: o mesmo rascunho foi enviado de novo; só o envio mais recente foi importado.' } as any })
      continue
    }
    // Rodada sem tempo sobrando: os próximos envios ficam para a próxima
    if (Date.now() > runEnds) {
      waiting++
      continue
    }
    if (!(await claim(payload, item.id))) continue
    const out = await submitDraft(payload, req, { markdown: String(item.markdown ?? ''), leadId: item.lead ?? null, deadline: runEnds })
    if (!out.ok && out.retryLater) {
      // Imagens ainda baixando: o envio continua pendente e o post só entra (e só avisa) quando todas estiverem prontas
      await payload.update({ collection: 'agent-inbox', id: item.id, overrideAccess: true, data: { result: outcomeText(out).slice(0, 2000) } as any })
      waiting++
      continue
    }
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
  return { imported, errors, waiting }
}
