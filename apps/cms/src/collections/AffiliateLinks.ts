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
    { name: 'label', label: 'Nome para o leitor', type: 'text', admin: { description: 'Ex.: "Booster Reinado Delta". Aparece na caixa de compra e na vitrine.' } },
    { name: 'image', label: 'Foto do produto (URL)', type: 'text', admin: { description: 'Foto do anúncio (http2.mlstatic.com…). Aparece pequena na caixa de compra.' } },
    { type: 'row', fields: [
      { name: 'price', label: 'Preço conferido (R$)', type: 'number', min: 0, admin: { width: '33%', step: 0.01 } },
      { name: 'checkedAt', label: 'Conferido em', type: 'date', admin: { width: '33%' } },
      {
        name: 'kind',
        label: 'Tipo',
        type: 'select',
        defaultValue: 'produto',
        admin: { width: '34%' },
        options: [
          { label: 'Produto de matéria', value: 'produto' },
          { label: 'Booster', value: 'booster' },
          { label: 'Blister', value: 'blister' },
          { label: 'Coleção / box', value: 'colecao' },
          { label: 'Baralho pronto', value: 'baralho' },
          { label: 'Acessório (sleeves, deck box)', value: 'acessorio' },
        ],
      },
    ] },
    { name: 'recommend', label: 'Mostrar na vitrine "Para jogar agora"', type: 'checkbox', defaultValue: false },
  ],
}
