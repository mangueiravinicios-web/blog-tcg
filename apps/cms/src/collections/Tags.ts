import type { CollectionConfig } from 'payload'
import { slugField } from 'payload'
import { isLoggedIn, isStaff } from '../lib/access'
import { slugifyField } from '../lib/slugify'

export const Tags: CollectionConfig = {
  slug: 'tags',
  labels: { singular: 'Tag', plural: 'Tags' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'kind', 'slug'], group: 'Conteúdo' },
  access: { read: () => true, create: isLoggedIn, update: isStaff, delete: isStaff },
  fields: [
    { name: 'name', label: 'Nome', type: 'text', required: true },
    slugField({ useAsSlug: 'name', slugify: slugifyField }),
    {
      name: 'kind',
      label: 'Tipo',
      type: 'select',
      defaultValue: 'outro',
      options: [
        { label: 'Coleção', value: 'colecao' },
        { label: 'Deck', value: 'deck' },
        { label: 'Pokémon', value: 'pokemon' },
        { label: 'Produto', value: 'produto' },
        { label: 'Evento', value: 'evento' },
        { label: 'Outro', value: 'outro' },
      ],
    },
    { name: 'description', label: 'Descrição (opcional)', type: 'textarea' },
  ],
}
