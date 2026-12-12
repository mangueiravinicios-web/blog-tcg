import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '../lib/access'

/**
 * Caixa de entrada dos agentes: rascunhos em markdown (com cabeçalho) esperando virar post.
 * A rotina do Claude Duet grava aqui direto no banco (conector do Supabase), sem login no painel.
 * A cada 5 min a função agendada "import-inbox" importa as linhas "pendente" como o /colar faz:
 * cria o rascunho "Em revisão" e, se houver pauta, marca a pauta como "virou rascunho".
 */
export const AgentInbox: CollectionConfig = {
  slug: 'agent-inbox',
  labels: { singular: 'Rascunho recebido', plural: 'Caixa do Duet' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'lead', 'post', 'createdAt'],
    group: 'Conteúdo',
    description: 'Rascunhos que os agentes mandam sem passar pelo /colar. Entram como posts "Em revisão" a cada 5 minutos.',
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'title', label: 'Título', type: 'text', admin: { readOnly: true, description: 'Preenchido ao importar.' } },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'pendente',
      index: true,
      options: [
        { label: 'Pendente', value: 'pendente' },
        { label: 'Importado', value: 'importado' },
        { label: 'Erro', value: 'erro' },
      ],
      admin: { description: 'Volte para "Pendente" para tentar de novo.' },
    },
    { name: 'markdown', label: 'Post em markdown (com cabeçalho)', type: 'textarea', required: true },
    { name: 'lead', label: 'Pauta', type: 'relationship', relationTo: 'leads' },
    { name: 'post', label: 'Rascunho criado', type: 'relationship', relationTo: 'posts', admin: { readOnly: true } },
    { name: 'result', label: 'Resultado', type: 'textarea', admin: { readOnly: true } },
  ],
}
