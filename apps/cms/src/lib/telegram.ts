import dns from 'dns'
import { createHmac, timingSafeEqual } from 'crypto'
import type { Payload } from 'payload'

/**
 * Revisão pelo Telegram: cada post que entra "Em revisão" chega no celular do dono com botões
 * (prévia, publicar, agendar, pedir ajuste). Só o chat do dono (TELEGRAM_CHAT_ID) é obedecido.
 * Variáveis: TELEGRAM_BOT_TOKEN (BotFather), TELEGRAM_CHAT_ID (preenchido depois do /start).
 */
// Na AWS a rota IPv6 até o Telegram às vezes não responde: prefere IPv4.
dns.setDefaultResultOrder('ipv4first')

const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN ?? ''
const OWNER = () => process.env.TELEGRAM_CHAT_ID ?? ''
const CMS = () => (process.env.CMS_PUBLIC_URL ?? process.env.URL ?? '').replace(/\/$/, '')
const WEB = () => (process.env.WEB_PUBLIC_URL ?? '').replace(/\/$/, '')

export const telegramEnabled = () => Boolean(TOKEN())

const sign = (s: string) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(s).digest('base64url').slice(0, 32)

/** Segredo que o Telegram manda no cabeçalho de cada chamada do webhook (derivado do PAYLOAD_SECRET). */
export const webhookSecret = () => sign('telegram-webhook')

const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** Link de prévia que abre sem login e expira (48 h). */
export const previewUrl = (id: string | number, hours = 48) => {
  const exp = Math.floor(Date.now() / 1000) + hours * 3600
  return `${CMS()}/previa/${id}?e=${exp}&t=${sign(`previa.${id}.${exp}`)}`
}
export const checkPreview = (id: string, e: string, t: string) =>
  Number(e) > Date.now() / 1000 && Boolean(t) && safeEq(t, sign(`previa.${id}.${e}`))

export const tg = async (method: string, body: Record<string, unknown>) => {
  const res = await fetch(`${process.env.TELEGRAM_API_URL ?? 'https://api.telegram.org'}/bot${TOKEN()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: any }
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description ?? res.status}`)
  return json.result
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/** Próximo horário bom (8h, 12h ou 18h de Brasília) a pelo menos 20 min daqui. */
export const nextSlot = (from = new Date()) => {
  const BRT = -3
  for (let d = 0; d < 3; d++) {
    for (const h of [8, 12, 18]) {
      const t = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + d, h - BRT, 0))
      if (t.getTime() - from.getTime() > 20 * 60_000) return t
    }
  }
  return new Date(from.getTime() + 3600_000)
}
const fmtSlot = (d: Date) =>
  d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

const firstLine = (s?: string) => (s ?? '').split('\n').map((l) => l.trim()).filter(Boolean)

/** Manda o card de revisão de um post para o dono. */
export const notifyReview = async (payload: Payload, post: any, reason: 'novo' | 'atualizado' | 'revisao-publicado') => {
  if (!telegramEnabled() || !OWNER()) return
  const notes = firstLine(post.agentNotes)
  const warnings = notes.filter((l) => l.startsWith('⚠')).map((l) => l.slice(0, 220))
  const sources = (post.sources ?? []).map((s: any) => s?.name).filter(Boolean).slice(0, 3).join(', ')
  const text = [
    `${reason === 'novo' ? '🆕 Novo post para revisar' : reason === 'revisao-publicado' ? '📝 Revisão de post publicado (o original segue no ar)' : '✏️ Post atualizado'} · #${post.id}`,
    `<b>${esc(post.title ?? '')}</b>`,
    post.dek ? esc(post.dek) : '',
    sources ? `Fontes: ${esc(sources)}` : '',
    post.heroImage ? '🖼 Com capa' : '⚠ Sem capa',
    ...warnings.map(esc),
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 3900)
  const slot = nextSlot()
  // Revisão de publicado: publicar é no painel, então o cartão não tem Publicar/Agendar/Descartar
  const panelUrl = `${(process.env.CMS_PUBLIC_URL ?? '').replace(/\/$/, '')}/admin/collections/posts/${post.id}`
  const keyboard = reason === 'revisao-publicado'
    ? { inline_keyboard: [[{ text: '👁 Ver prévia', url: previewUrl(post.id) }], [{ text: '🛠 Abrir no painel', url: panelUrl }], [{ text: '✏️ Pedir ajuste', callback_data: `aj:${post.id}` }]] }
    : {
    inline_keyboard: [
      [{ text: '👁 Ver prévia', url: previewUrl(post.id) }],
      [
        { text: '✅ Publicar agora', callback_data: `pub:${post.id}` },
        { text: `🕒 Agendar ${fmtSlot(slot)}`, callback_data: `agd:${post.id}:${slot.getTime()}` },
      ],
      [
        { text: '✏️ Pedir ajuste', callback_data: `aj:${post.id}` },
        { text: '🗑 Descartar', callback_data: `dsc:${post.id}` },
      ],
    ],
  }
  try {
    await tg('sendMessage', { chat_id: OWNER(), text, parse_mode: 'HTML', reply_markup: keyboard, disable_web_page_preview: true })
  } catch (err) {
    payload.logger.warn({ err, msg: '[telegram] não consegui avisar a revisão' })
  }
}

/** Busca o rascunho mais recente do post (é ele que vai ao ar). */
const latestDraft = (payload: Payload, id: string) =>
  payload.findByID({ collection: 'posts', id, draft: true, depth: 0, overrideAccess: true })

const publishNow = async (payload: Payload, id: string) => {
  const { createdAt, updatedAt, ...data } = (await latestDraft(payload, id)) as any
  await payload.update({
    collection: 'posts',
    id,
    draft: false,
    overrideAccess: true,
    context: { internalPublish: true },
    data: { ...data, editorialStatus: 'aprovado', _status: 'published' },
  })
  return data
}

const schedule = async (payload: Payload, id: string, when: Date) => {
  const doc = (await latestDraft(payload, id)) as any
  await payload.update({
    collection: 'posts',
    id,
    draft: true,
    overrideAccess: true,
    context: { internalPublish: true },
    data: { editorialStatus: 'aprovado', scheduledFor: when.toISOString() },
  })
  return doc
}

/** Pedido de ajuste: o post volta a rascunho e a pauta volta para a fila do Duet com o pedido. */
const requestChanges = async (payload: Payload, id: string, request: string) => {
  const doc = (await latestDraft(payload, id)) as any
  const notes = [`AJUSTE PEDIDO (${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}): ${request}`, doc.agentNotes]
    .filter(Boolean)
    .join('\n\n')
  await payload.update({
    collection: 'posts',
    id,
    draft: true,
    overrideAccess: true,
    context: { internalPublish: true, skipTelegram: true },
    data: { editorialStatus: 'rascunho', agentNotes: notes },
  })
  const leads = await payload.find({ collection: 'leads', where: { post: { equals: id } }, limit: 1, depth: 0, overrideAccess: true })
  const lead = leads.docs[0] as any
  if (lead) {
    await payload.update({
      collection: 'leads',
      id: lead.id,
      overrideAccess: true,
      data: { status: 'nova', priority: '3', note: `AJUSTE no post ${id}: ${request}`.slice(0, 1000) } as any,
    })
  }
  return { doc, lead }
}

const discard = async (payload: Payload, id: string) => {
  const doc = (await latestDraft(payload, id)) as any
  await payload.update({
    collection: 'posts',
    id,
    draft: true,
    overrideAccess: true,
    context: { internalPublish: true, skipTelegram: true },
    data: { editorialStatus: 'rascunho', agentNotes: ['DESCARTADO pelo dono no Telegram.', doc.agentNotes].filter(Boolean).join('\n\n') },
  })
  const leads = await payload.find({ collection: 'leads', where: { post: { equals: id } }, limit: 1, depth: 0, overrideAccess: true })
  if (leads.docs[0]) await payload.update({ collection: 'leads', id: leads.docs[0].id, overrideAccess: true, data: { status: 'descartada' } as any })
  return doc
}

const ASK_PREFIX = '✏️ O que ajustar no post #'

/** Trata uma atualização do webhook do Telegram. */
export const handleUpdate = async (payload: Payload, update: any) => {
  const msg = update.message
  const cb = update.callback_query
  const chatId = String(msg?.chat?.id ?? cb?.message?.chat?.id ?? '')
  if (!chatId) return

  // Antes de ter dono configurado: só informa o código do chat (para configurar TELEGRAM_CHAT_ID).
  if (!OWNER()) {
    payload.logger.info(`[telegram] chat sem dono configurado: ${chatId}`)
    if (msg) await tg('sendMessage', { chat_id: chatId, text: `Olá! Para eu te reconhecer como dono, o código deste chat é ${chatId}.` })
    return
  }
  if (chatId !== OWNER()) return // ignora qualquer outra pessoa

  if (cb) {
    const [action, id, extra] = String(cb.data ?? '').split(':')
    const answer = (text: string) => tg('answerCallbackQuery', { callback_query_id: cb.id, text }).catch(() => null)
    const append = (line: string) =>
      tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cb.message.message_id, reply_markup: { inline_keyboard: [] } })
        .then(() => tg('sendMessage', { chat_id: chatId, text: line, reply_to_message_id: cb.message.message_id }))
        .catch(() => null)
    try {
      if (action === 'pub') {
        const doc = await publishNow(payload, id)
        await answer('Publicado!')
        await append(`✅ Publicado: ${doc.title}\nO site atualiza em 1 ou 2 minutos.${WEB() ? `\n${WEB()}` : ''}`)
      } else if (action === 'agd') {
        const when = new Date(Number(extra))
        const doc = await schedule(payload, id, when)
        await answer('Agendado!')
        await append(`🕒 Agendado para ${fmtSlot(when)}: ${doc.title}`)
      } else if (action === 'aj') {
        await answer('Me diga o que ajustar')
        await tg('sendMessage', {
          chat_id: chatId,
          text: `${ASK_PREFIX}${id}? Responda esta mensagem (texto ou áudio transcrito).`,
          reply_markup: { force_reply: true, input_field_placeholder: 'Ex.: trocar a capa, conferir o preço do Meowth' },
        })
      } else if (action === 'dsc') {
        const doc = await discard(payload, id)
        await answer('Descartado')
        await append(`🗑 Descartado: ${doc.title}`)
      }
    } catch (e) {
      await answer('Não deu certo')
      await tg('sendMessage', { chat_id: chatId, text: `Não consegui: ${(e as Error).message}`.slice(0, 900) }).catch(() => null)
    }
    return
  }

  if (msg) {
    const replied = String(msg.reply_to_message?.text ?? '')
    const text = String(msg.text ?? '').trim()
    if (replied.startsWith(ASK_PREFIX) && text) {
      const id = replied.slice(ASK_PREFIX.length).match(/^\d+/)?.[0]
      if (id) {
        const { doc, lead } = await requestChanges(payload, id, text)
        await tg('sendMessage', {
          chat_id: chatId,
          text: lead
            ? `Anotado. "${doc.title}" voltou para o Duet com o seu pedido e chega de novo aqui quando ele refizer.`
            : `Anotado nas notas do post "${doc.title}". Ele não veio de uma pauta, então ajuste no painel.`,
        })
        return
      }
    }
    if (text === '/start' || text === '/ajuda') {
      await tg('sendMessage', {
        chat_id: chatId,
        text: 'Pronto! Vou te mandar aqui cada post que entrar em revisão, com botões para ver a prévia, publicar, agendar ou pedir ajuste. Às 20h mando o resumo do dia. /fila mostra o que está esperando. O site atualiza uma vez por dia útil, às 18h; /publicarsite força a atualização agora (só para urgência).',
      })
      return
    }
    if (text === '/publicarsite') {
      // Exceção ao build diário: notícia urgente ou correção crítica (custa 1 deploy, 15 créditos)
      const { fireSiteBuild } = await import('./rebuild')
      const r = await fireSiteBuild('Urgente (Telegram /publicarsite)')
      await tg('sendMessage', {
        chat_id: chatId,
        text: r.ok
          ? '🚨 Build urgente disparado: o site atualiza em ~2 min. (Exceção ao build diário — usa 15 créditos.)'
          : 'Não consegui disparar o build (WEB_BUILD_HOOK_URL ausente ou erro).',
      })
      return
    }
    if (text === '/fila') {
      await sendQueue(payload)
      return
    }
  }
}

const pendingReview = (payload: Payload) =>
  payload.find({ collection: 'posts', draft: true, depth: 0, limit: 20, overrideAccess: true, where: { editorialStatus: { equals: 'revisao' } }, sort: '-updatedAt' })

/** Lista o que está esperando revisão, cada um com seus botões. */
export const sendQueue = async (payload: Payload) => {
  const res = await pendingReview(payload)
  if (!res.docs.length) {
    await tg('sendMessage', { chat_id: OWNER(), text: 'Nada esperando revisão agora. 👌' })
    return
  }
  for (const post of res.docs) await notifyReview(payload, post, 'novo')
}

/** Resumo do dia (20h): esperando, publicados e agendados nas últimas 24 h. */
export const sendDigest = async (payload: Payload) => {
  if (!telegramEnabled() || !OWNER()) return { sent: false }
  const since = new Date(Date.now() - 24 * 3600_000).toISOString()
  const [waiting, published, scheduled, adjust] = await Promise.all([
    pendingReview(payload),
    payload.find({ collection: 'posts', depth: 0, limit: 20, overrideAccess: true, where: { and: [{ _status: { equals: 'published' } }, { publishedAt: { greater_than: since } }] } }),
    payload.find({ collection: 'posts', draft: true, depth: 0, limit: 20, overrideAccess: true, where: { editorialStatus: { equals: 'agendado' } } }),
    payload.find({ collection: 'leads', depth: 0, limit: 20, overrideAccess: true, where: { note: { like: 'AJUSTE' } } }),
  ])
  const list = (docs: any[]) => docs.map((d) => `• ${esc(d.title)}`).join('\n')
  const text = [
    '📋 <b>Resumo do dia</b>',
    `Esperando revisão: ${waiting.totalDocs}${waiting.docs.length ? `\n${list(waiting.docs)}` : ''}`,
    `Publicados em 24 h: ${published.totalDocs}${published.docs.length ? `\n${list(published.docs)}` : ''}`,
    `Agendados: ${scheduled.totalDocs}${scheduled.docs.length ? `\n${list(scheduled.docs)}` : ''}`,
    adjust.totalDocs ? `Ajustes pedidos aguardando o redator: ${adjust.totalDocs}` : '',
    waiting.totalDocs ? 'Mande /fila para revisar agora.' : '',
  ]
    .filter(Boolean)
    .join('\n\n')
  await tg('sendMessage', { chat_id: OWNER(), text, parse_mode: 'HTML' })
  return { sent: true }
}

/** Liga o webhook do robô no endereço do painel (idempotente). */
export const ensureWebhook = async (payload: Payload) => {
  if (!telegramEnabled() || !CMS()) return
  const url = `${CMS()}/api/telegram/webhook`
  try {
    const info = await tg('getWebhookInfo', {})
    if (info?.url === url) return
    await tg('setWebhook', { url, secret_token: webhookSecret(), allowed_updates: ['message', 'callback_query'], drop_pending_updates: false })
    await tg('setMyCommands', {
      commands: [
        { command: 'fila', description: 'Posts esperando revisão' },
        { command: 'ajuda', description: 'Como funciona' },
      ],
    }).catch(() => null)
    payload.logger.info('[telegram] webhook configurado')
  } catch (err) {
    payload.logger.warn({ err, msg: '[telegram] não consegui configurar o webhook' })
  }
}

export const checkWebhookSecret = (header: string | null) => Boolean(header) && safeEq(header!, webhookSecret())

/**
 * Post acabou de ir ao ar: manda o texto pronto para colar no canal do WhatsApp
 * (canais não têm API de publicação, então o envio é manual). Link com UTM para medir no Analytics.
 */
export const sendWhatsAppText = async (payload: Payload, post: any) => {
  if (!telegramEnabled()) return
  try {
    const catId = typeof post.category === 'object' ? post.category?.id : post.category
    const cat: any = catId ? await payload.findByID({ collection: 'categories', id: catId, depth: 0, overrideAccess: true }).catch(() => null) : null
    const base = (process.env.WEB_PUBLIC_URL ?? '').replace(/\/$/, '')
    const url = `${base}/${cat?.slug ?? ''}/${post.slug}/?utm_source=whatsapp&utm_medium=canal&utm_campaign=post`
    const title = `${post.isRumor && !/^\s*\[?rumor/i.test(post.title) ? '[Rumor] ' : ''}${post.title}`
    const text = [`*${title}*`, '', post.dek, '', `👉 ${url}`].join('\n')
    await tg('sendMessage', { chat_id: OWNER(), text: `📣 Publicado: #${post.id}. Entra no site no build diário (18h, dias úteis) ou agora com /publicarsite. Poste no canal do WhatsApp depois disso (copie a próxima mensagem):`, disable_web_page_preview: true })
    await tg('sendMessage', { chat_id: OWNER(), text, disable_web_page_preview: true })
  } catch (err) {
    payload.logger.warn({ err, msg: '[telegram] não consegui mandar o texto do WhatsApp' })
  }
}
