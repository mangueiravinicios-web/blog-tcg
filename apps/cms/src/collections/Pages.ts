import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'
import { isAdmin, publishedOrLoggedIn } from '../lib/access'
import { slugifyField } from '../lib/slugify'
import { rebuildOnChange, rebuildOnDelete } from '../lib/hooks'
import { richTextEditor } from '../lexical'

export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: { singular: 'Página', plural: 'Páginas institucionais' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    group: 'Conteúdo',
    description: 'Sobre, Política editorial, Contato, Transparência (afiliados)… Aparecem em /slug.',
  },
  access: { read: publishedOrLoggedIn, create: isAdmin, update: isAdmin, delete: isAdmin },
  versions: { drafts: true, maxPerDoc: 20 },
  hooks: { afterChange: [rebuildOnChange('Página')], afterDelete: [rebuildOnDelete('Página')] },
  fields: [
    { name: 'title', label: 'Título', type: 'text', required: true },
    slugField({ useAsSlug: 'title', slugify: slugifyField }),
    { name: 'summary', label: 'Resumo', type: 'textarea', required: true },
    { name: 'content', label: 'Conteúdo', type: 'richText', editor: richTextEditor, required: true },
    { name: 'showInFooter', label: 'Link no rodapé', type: 'checkbox', defaultValue: true },
  ],
}
