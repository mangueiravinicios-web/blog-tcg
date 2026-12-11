import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'
import { isLoggedIn, isStaff } from '../lib/access'
import { slugifyField } from '../lib/slugify'
import { rebuildOnChange, rebuildOnDelete } from '../lib/hooks'

/**
 * Links curtos /ir/<slug> → destino (com tag de afiliado).
 * Trocar o destino aqui atualiza todos os posts no próximo build, sem editar post a post.
 */
export const AffiliateLinks: CollectionConfig = {
  slug: 'affiliate-links',
  labels: { singular: 'Link de afiliado', plural: 'Links de afiliado' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'slug', 'store', 'program', 'updatedAt'],
    group: 'Preços e afiliados',
    description: 'Cada link vira um endereço curto /ir/nome-do-link no site (redireciona com rel="sponsored").',
  },
  access: { read: () => true, create: isLoggedIn, update: isStaff, delete: isStaff },
  hooks: { afterChange: [rebuildOnChange('Link de afiliado')], afterDelete: [rebuildOnDelete('Link de afiliado')] },
  fields: [
    { name: 'name', label: 'Nome interno', type: 'text', required: true },
    slugField({ useAsSlug: 'name', slugify: slugifyField }),
    { name: 'url', label: 'URL de destino (já com tag de afiliado)', type: 'text', required: true },
    { name: 'store', label: 'Loja', type: 'relationship', relationTo: 'stores' },
    {
      name: 'program',
      label: 'Programa',
      type: 'select',
      defaultValue: 'nenhum',
      options: [
        { label: 'Amazon Associados', value: 'amazon' },
        { label: 'Shopee Afiliados', value: 'shopee' },
        { label: 'Mercado Livre Afiliados', value: 'mercadolivre' },
        { label: 'Sem programa (link comum)', value: 'nenhum' },
      ],
    },
  ],
}
