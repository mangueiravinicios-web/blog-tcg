import type { CollectionConfig } from 'payload'
import { isLoggedIn, isStaff } from '../lib/access'

/**
 * Pautas: links de notícia esperando virar post.
 * Entram pela coleta automática (feeds), pelo Muse (redes sociais) ou à mão em /pauta.
 * O Duet pega as "novas", escreve o rascunho e marca como "virou rascunho".
 */
export const Leads: CollectionConfig = {
  slug: 'leads',
  labels: { singular: 'Pauta', plural: 'Pautas' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'source', 'priority', 'createdAt'],
    group: 'Conteúdo',
    description: 'Fila de pautas. Novas entram pela coleta automática, pelo Muse ou em /pauta; o Duet transforma em rascunhos.',
    pagination: { defaultLimit: 50 },
  },
  defaultSort: '-createdAt',
  access: { read: isLoggedIn, create: isLoggedIn, update: isLoggedIn, delete: isStaff },
  indexes: [{ fields: ['status', 'createdAt'] }],
  fields: [
    { name: 'title', label: 'Manchete', type: 'text', required: true },
    { name: 'url', label: 'Link', type: 'text', required: true, unique: true, index: true },
    { name: 'source', label: 'Fonte', type: 'text' },
    {
      name: 'channel',
      label: 'Origem',
      type: 'select',
      defaultValue: 'feed',
      options: [
        { label: 'Coleta automática (feeds)', value: 'feed' },
        { label: 'Muse (redes sociais)', value: 'muse' },
        { label: 'Manual', value: 'manual' },
      ],
    },
    { name: 'language', label: 'Idioma', type: 'select', defaultValue: 'en', options: ['pt', 'en', 'ja', 'outro'].map((v) => ({ label: v, value: v })) },
    { name: 'summary', label: 'Resumo / por que importa', type: 'textarea' },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'nova',
      index: true,
      options: [
        { label: 'Nova', value: 'nova' },
        { label: 'Em produção', value: 'producao' },
        { label: 'Virou rascunho', value: 'rascunho' },
        { label: 'Descartada', value: 'descartada' },
      ],
    },
    { name: 'priority', label: 'Prioridade', type: 'select', defaultValue: '2', options: [{ label: 'Alta', value: '3' }, { label: 'Normal', value: '2' }, { label: 'Baixa', value: '1' }] },
    { name: 'isRumor', label: 'Parece rumor/vazamento', type: 'checkbox', defaultValue: false },
    { name: 'post', label: 'Rascunho gerado', type: 'relationship', relationTo: 'posts' },
    { name: 'note', label: 'Observação', type: 'textarea' },
  ],
}
