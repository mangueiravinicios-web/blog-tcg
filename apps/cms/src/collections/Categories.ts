import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'
import { isAdmin } from '../lib/access'
import { slugifyField } from '../lib/slugify'
import { rebuildOnChange, rebuildOnDelete } from '../lib/hooks'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: { singular: 'Editoria', plural: 'Editorias' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'slug', 'order'], group: 'Conteúdo' },
  defaultSort: 'order',
  access: { read: () => true, create: isAdmin, update: isAdmin, delete: isAdmin },
  hooks: { afterChange: [rebuildOnChange('Editoria')], afterDelete: [rebuildOnDelete('Editoria')] },
  fields: [
    { name: 'name', label: 'Nome', type: 'text', required: true },
    slugField({ useAsSlug: 'name', slugify: slugifyField }),
    {
      name: 'description',
      label: 'Descrição',
      type: 'textarea',
      required: true,
      admin: { description: 'Uma ou duas frases. Vai para o topo da página da editoria, meta description e llms.txt.' },
    },
    { name: 'order', label: 'Ordem no menu', type: 'number', defaultValue: 10 },
    { name: 'showInNav', label: 'Mostrar no menu', type: 'checkbox', defaultValue: true },
  ],
}
