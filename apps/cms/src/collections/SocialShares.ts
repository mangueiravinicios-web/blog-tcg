import type { CollectionConfig } from 'payload'
import { isAdmin, isStaff } from '../lib/access'

/**
 * Registro de cada post enviado às redes pelo Buffer.
 * Apagar o registro de um post faz ele ser enviado de novo na próxima rodada.
 */
export const SocialShares: CollectionConfig = {
  slug: 'social-shares',
  labels: { singular: 'Divulgação', plural: 'Divulgações' },
  admin: {
    useAsTitle: 'title',
    group: 'Conteúdo',
    defaultColumns: ['title', 'status', 'sentChannels', 'updatedAt'],
    description:
      'Posts enviados ao Buffer (X, Threads, Instagram). Apague um registro para reenviar o post na próxima rodada (a cada 10 min).',
  },
  defaultSort: '-updatedAt',
  access: { read: isStaff, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'title', label: 'Post', type: 'text', admin: { readOnly: true } },
    { name: 'post', label: 'Post vinculado', type: 'relationship', relationTo: 'posts', unique: true, index: true, required: true },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      defaultValue: 'parcial',
      options: [
        { label: 'Enviado', value: 'enviado' },
        { label: 'Parcial (vai tentar de novo)', value: 'parcial' },
        { label: 'Falhou (3 tentativas)', value: 'falhou' },
      ],
    },
    { name: 'sentChannels', label: 'Redes enviadas', type: 'text', admin: { readOnly: true, description: 'Ex.: twitter, threads, instagram' } },
    { name: 'attempts', label: 'Tentativas', type: 'number', defaultValue: 0, admin: { readOnly: true } },
    { name: 'log', label: 'Registro', type: 'textarea', admin: { readOnly: true } },
  ],
}
