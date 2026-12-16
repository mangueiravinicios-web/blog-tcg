import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { APIError, slugField } from 'payload'
import { hasRole, isLoggedIn, isStaff, publishedOrLoggedIn } from '../lib/access'
import { slugifyField } from '../lib/slugify'
import { rebuildOnChange, rebuildOnDelete } from '../lib/hooks'
import { richTextEditor } from '../lexical'
import { isEmptyRichText } from '../lib/lexicalBuild'
import { POST_FORMATS, templateFor, type PostFormat } from '../lib/templates'
import { buildSocialTexts } from '../lib/socialText'
import { photoPatchWithin } from '../lib/retryCovers'
import { sendWhatsAppText, notifyReview, telegramEnabled } from '../lib/telegram'

export const EDITORIAL_STATUSES = [
  { label: '1 · Rascunho', value: 'rascunho' },
  { label: '2 · Em revisão', value: 'revisao' },
  { label: '3 · Aprovado', value: 'aprovado' },
  { label: '4 · Agendado', value: 'agendado' },
  { label: '5 · Publicado', value: 'publicado' },
] as const

/**
 * Fluxo editorial:
 * rascunho → revisão → aprovado → agendado (se houver data futura) → publicado.
 * Só administradores publicam. Agentes de IA só criam rascunhos "em revisão".
 */
const editorialFlow: CollectionBeforeChangeHook = ({ data, originalDoc, operation, req, context }) => {
  const internal = Boolean(context?.internalPublish)
  const isAdmin = hasRole(req, 'admin')
  const isAgent = hasRole(req, 'agent')

  // Agentes nunca publicam e sempre entram na fila de revisão
  if (isAgent) {
    data._status = 'draft'
    if (operation === 'create' || !originalDoc?.editorialStatus || originalDoc.editorialStatus === 'rascunho') {
      data.editorialStatus = 'revisao'
    } else {
      data.editorialStatus = originalDoc.editorialStatus
    }
    data.origin = 'agente'
  }

  // Revisão de um post publicado (pela caixa do Duet): só versão rascunho "Em revisão";
  // o publicado continua no ar e só sai do lugar quando alguém publicar no painel
  if (context?.reviewPublished) {
    data._status = 'draft'
    data.editorialStatus = 'revisao'
    return data
  }

  // Estrutura do formato no primeiro salvamento
  if (operation === 'create' && isEmptyRichText(data.content) && data.format) {
    data.content = templateFor(data.format as PostFormat)
  }

  const publishing = data._status === 'published'

  if (publishing) {
    if (!isAdmin && !internal) {
      throw new APIError('Só administradores podem publicar. Mude o status para "Em revisão".', 403)
    }
    const now = new Date().toISOString()
    // Publicar pela interface = aprovação explícita do dono
    data.editorialStatus = 'publicado'
    if (!originalDoc?.publishedAt && !data.publishedAt) data.publishedAt = now
    if (data.markAsUpdated) {
      data.contentUpdatedAt = now
      data.markAsUpdated = false
    }
    data.scheduledFor = null
    return data
  }

  // Agendamento: aprovado + data ⇒ agendado (data no passado publica na próxima verificação)
  const scheduled = data.scheduledFor ? new Date(data.scheduledFor) : null
  if (data.editorialStatus === 'aprovado' && scheduled) {
    data.editorialStatus = 'agendado'
  }
  if (data.editorialStatus === 'agendado') {
    if (!isAdmin && !internal && originalDoc?.editorialStatus !== 'agendado') {
      throw new APIError('Só administradores aprovam e agendam posts.', 403)
    }
    if (!scheduled) data.editorialStatus = 'aprovado'
  }
  if (data.editorialStatus === 'aprovado' && !isAdmin && !internal && originalDoc?.editorialStatus !== 'aprovado') {
    throw new APIError('Só administradores aprovam posts.', 403)
  }
  // Despublicou? volta para aprovado
  if (data._status === 'draft' && originalDoc?._status === 'published' && data.editorialStatus === 'publicado') {
    data.editorialStatus = 'aprovado'
  }
  return data
}

/**
 * Ao aprovar, agendar ou publicar: completa as fotos (pelo menos 2; meta/torneio usam as cartas).
 * Busca com prazo de 8 s para não travar o botão; o que faltar a rotina de 30 min completa
 * enquanto o post não sai (aprovado/agendado).
 */
const fillPhotos: CollectionBeforeChangeHook = async ({ data, originalDoc, req, context }) => {
  if (context?.skipPhotos) return data
  const was = originalDoc?.editorialStatus
  const going = ['aprovado', 'agendado', 'publicado'].includes(data.editorialStatus) || data._status === 'published'
  const already = ['aprovado', 'agendado', 'publicado'].includes(was) && originalDoc?._status === data._status
  if (!going || already) return data
  try {
    const patch = await photoPatchWithin(req.payload, { ...originalDoc, ...data, id: originalDoc?.id }, 8000)
    if (patch) Object.assign(data, patch)
  } catch (err) {
    req.payload.logger.warn({ err, msg: '[imagem] busca na aprovação falhou' })
  }
  return data
}

/** Ao aprovar/agendar/publicar, preenche os textos das redes que estiverem vazios (dá para editar depois). */
const fillSocialTexts: CollectionBeforeChangeHook = async ({ data, req }) => {
  const ready = ['aprovado', 'agendado', 'publicado'].includes(data.editorialStatus) || data._status === 'published'
  const social = (data.social ??= {})
  if (!ready || social.enabled === false || (social.x && social.threads && social.instagram)) return data
  try {
    const id = (v: any) => (v && typeof v === 'object' ? v.id : v)
    const category = data.category
      ? await req.payload.findByID({ collection: 'categories', id: id(data.category), depth: 0, req, overrideAccess: true })
      : null
    const tagIds = (data.tags ?? []).map(id).filter(Boolean)
    const tags = tagIds.length
      ? (await req.payload.find({ collection: 'tags', where: { id: { in: tagIds } }, depth: 0, limit: 50, req, overrideAccess: true })).docs
      : []
    const web = (process.env.WEB_PUBLIC_URL || 'http://localhost:4321').replace(/\/$/, '')
    const auto = buildSocialTexts({
      title: data.title,
      dek: data.dek,
      isRumor: data.isRumor,
      content: data.content,
      url: `${web}/${(category as any)?.slug ?? ''}/${data.slug}`,
      tagNames: tags.map((t: any) => t.name),
    })
    social.x ||= auto.x
    social.threads ||= auto.threads
    social.instagram ||= auto.instagram
  } catch (err) {
    req.payload.logger.warn({ err, msg: '[redes] não consegui gerar os textos' })
  }
  return data
}

/** Post que entra (ou volta) "Em revisão" pelo agente: avisa o dono no Telegram. */
const notifyTelegram: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req, context }) => {
  // Acabou de ir ao ar → texto pronto para o canal do WhatsApp
  if (telegramEnabled() && doc._status === 'published' && previousDoc?._status !== 'published') {
    await sendWhatsAppText(req.payload, doc)
    return doc
  }
  if (context?.skipTelegram || !telegramEnabled() || doc.editorialStatus !== 'revisao') return doc
  const entered = operation === 'create' || previousDoc?.editorialStatus !== 'revisao'
  const agentUpdate = hasRole(req, 'agent') && operation === 'update'
  if (!entered && !agentUpdate) return doc
  // Agente reenviando o mesmo post em sequência: um aviso de "atualizado" a cada 30 min no máximo
  if (!entered && previousDoc?.updatedAt && Date.now() - new Date(previousDoc.updatedAt).getTime() < 30 * 60_000) return doc
  await notifyReview(req.payload, doc, context?.reviewPublished ? 'revisao-publicado' : entered ? 'novo' : 'atualizado')
  return doc
}

export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Post', plural: 'Posts' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'editorialStatus', 'scheduledFor', 'origin', 'updatedAt'],
    listSearchableFields: ['title', 'dek', 'slug'],
    group: 'Conteúdo',
    pagination: { defaultLimit: 25 },
    description:
      'Fluxo: Rascunho → Em revisão → Aprovado → Agendado → Publicado. Para agendar, marque "Aprovado" e preencha "Publicar em" (horário de Brasília).',
  },
  defaultSort: '-updatedAt',
  access: {
    read: publishedOrLoggedIn,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isStaff,
    readVersions: isLoggedIn,
  },
  versions: {
    drafts: { autosave: { interval: 2000 } },
    maxPerDoc: 50,
  },
  hooks: {
    beforeChange: [editorialFlow, fillPhotos, fillSocialTexts],
    afterChange: [rebuildOnChange('Post'), notifyTelegram],
    afterDelete: [rebuildOnDelete('Post')],
  },
  indexes: [{ fields: ['editorialStatus', 'scheduledFor'] }],
  fields: [
    {
      name: 'title',
      label: 'Título',
      type: 'text',
      required: true,
      maxLength: 120,
      admin: { description: 'Forte e específico. Ideal: 55–70 caracteres, com a palavra-chave no começo.' },
    },
    {
      name: 'dek',
      label: 'Linha fina (resposta direta)',
      type: 'textarea',
      required: true,
      maxLength: 320,
      admin: {
        description:
          'Responde a pergunta principal em 1–2 frases. É o trecho que Google e assistentes de IA citam. Também vira a meta description se o SEO estiver vazio.',
      },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Conteúdo',
          fields: [
            { name: 'heroImage', label: 'Imagem de destaque', type: 'upload', relationTo: 'media', admin: { description: 'Se ficar vazia, ao aprovar o painel busca a foto oficial nas fontes do post (Pokémon, Copag e páginas de produto das lojas). Sem foto, usa a capa automática.' } },
            {
              name: 'content',
              label: 'Corpo',
              type: 'richText',
              editor: richTextEditor,
              admin: { description: 'Use intertítulos (H2). Blocos disponíveis no "+" : Tabela de preços, Onde comprar, Veredito, Top 8, Decklist, Destaque, YouTube.' },
            },
          ],
        },
        {
          label: 'Fontes',
          fields: [
            {
              name: 'sources',
              label: 'Fontes',
              type: 'array',
              labels: { singular: 'Fonte', plural: 'Fontes' },
              admin: { description: 'Toda notícia cita as fontes. Aparecem no fim do post e nos dados estruturados.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', label: 'Nome', type: 'text', required: true, admin: { width: '35%' } },
                    { name: 'url', label: 'URL', type: 'text', admin: { width: '45%' } },
                    {
                      name: 'language',
                      label: 'Idioma',
                      type: 'select',
                      defaultValue: 'pt',
                      admin: { width: '20%' },
                      options: [
                        { label: 'Português', value: 'pt' },
                        { label: 'Inglês', value: 'en' },
                        { label: 'Japonês', value: 'ja' },
                        { label: 'Espanhol', value: 'es' },
                        { label: 'Outro', value: 'outro' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              name: 'dataAsOf',
              label: 'Dados atualizados em',
              type: 'date',
              admin: {
                date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' },
                description: 'Para meta, preços e resultados: a data de referência dos números.',
              },
            },
          ],
        },
        {
          label: 'Perguntas frequentes',
          fields: [
            {
              name: 'faq',
              label: 'Perguntas e respostas',
              type: 'array',
              labels: { singular: 'Pergunta', plural: 'Perguntas' },
              admin: { description: 'Geram a seção "Perguntas frequentes" e dados estruturados FAQPage.' },
              fields: [
                { name: 'question', label: 'Pergunta', type: 'text', required: true },
                { name: 'answer', label: 'Resposta', type: 'textarea', required: true },
              ],
            },
          ],
        },
        {
          label: 'Redes sociais',
          description:
            'Ao publicar, o post vai sozinho para o Buffer (X, Threads e Instagram) em até 15 minutos. Os textos são gerados ao aprovar; edite à vontade. Para reenviar, apague o registro em Conteúdo → Divulgações.',
          fields: [
            {
              name: 'social',
              label: false,
              type: 'group',
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'enabled', label: 'Divulgar nas redes ao publicar', type: 'checkbox', defaultValue: true, admin: { width: '50%' } },
                    {
                      name: 'mode',
                      label: 'Quando postar',
                      type: 'select',
                      defaultValue: 'agora',
                      admin: { width: '50%' },
                      options: [
                        { label: 'Assim que publicar', value: 'agora' },
                        { label: 'No próximo horário da fila do Buffer', value: 'fila' },
                      ],
                    },
                  ],
                },
                { name: 'x', label: 'X (até 280; o link conta 23)', type: 'textarea', admin: { rows: 5 } },
                { name: 'threads', label: 'Threads (até 500)', type: 'textarea', admin: { rows: 6 } },
                {
                  name: 'instagram',
                  label: 'Instagram (legenda; link não é clicável, vai "link na bio")',
                  type: 'textarea',
                  admin: { rows: 9, description: 'A imagem do Instagram é a capa vertical 4:5 gerada automaticamente.' },
                },
              ],
            },
          ],
        },
        {
          label: 'Importação',
          fields: [
            {
              name: 'origin',
              label: 'Origem',
              type: 'select',
              defaultValue: 'manual',
              options: [
                { label: 'Manual', value: 'manual' },
                { label: 'Agente de IA', value: 'agente' },
                { label: 'Arquivo', value: 'arquivo' },
              ],
              admin: { readOnly: true },
            },
            {
              name: 'externalId',
              label: 'ID externo',
              type: 'text',
              unique: true,
              index: true,
              admin: { readOnly: true, description: 'Evita importar a mesma pauta duas vezes.' },
            },
            { name: 'agentNotes', label: 'Notas do agente para o revisor', type: 'textarea' },
          ],
        },
      ],
    },
    // ——— Barra lateral ———
    {
      name: 'editorialStatus',
      label: 'Status editorial',
      type: 'select',
      required: true,
      defaultValue: 'rascunho',
      index: true,
      options: [...EDITORIAL_STATUSES],
      admin: { position: 'sidebar' },
    },
    {
      name: 'scheduledFor',
      label: 'Publicar em (Brasília)',
      type: 'date',
      timezone: { defaultTimezone: 'America/Sao_Paulo', supportedTimezones: [{ label: 'Brasília', value: 'America/Sao_Paulo' }] },
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd/MM/yyyy HH:mm', timeIntervals: 15 },
        description: 'Com status "Aprovado", o post entra na fila e publica sozinho neste horário.',
      },
    },
    {
      name: 'format',
      label: 'Formato',
      type: 'select',
      required: true,
      defaultValue: 'noticia',
      options: [...POST_FORMATS],
      admin: { position: 'sidebar', description: 'Ao criar, o corpo vem com a estrutura do formato.' },
    },
    { name: 'category', label: 'Editoria', type: 'relationship', relationTo: 'categories', required: true, admin: { position: 'sidebar' } },
    { name: 'tags', label: 'Tags', type: 'relationship', relationTo: 'tags', hasMany: true, admin: { position: 'sidebar' } },
    {
      name: 'isRumor',
      label: 'Rumor / vazamento',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Exibe o selo discreto de rumor e separa do conteúdo oficial.' },
    },
    {
      name: 'evergreen',
      label: 'Guia evergreen',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Destacado em /guias e no llms.txt. Mantenha atualizado.' },
    },
    { name: 'featured', label: 'Destaque na home', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar' } },
    ...[slugField({ useAsSlug: 'title', slugify: slugifyField, position: 'sidebar' })],
    {
      name: 'authors',
      label: 'Autoria',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      filterOptions: { showAsAuthor: { equals: true } },
      defaultValue: ({ user }) => (user && !(user as any).roles?.includes('agent') ? [user.id] : []),
      admin: { position: 'sidebar' },
    },
    {
      name: 'publishedAt',
      label: 'Publicado em',
      type: 'date',
      index: true,
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd/MM/yyyy HH:mm' } },
    },
    {
      name: 'markAsUpdated',
      label: 'Marcar como atualização relevante',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Ao publicar, grava "Atualizado em" com a data de agora.' },
    },
    {
      name: 'contentUpdatedAt',
      label: 'Atualizado em',
      type: 'date',
      admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime', displayFormat: 'dd/MM/yyyy HH:mm' } },
    },
  ],
}
