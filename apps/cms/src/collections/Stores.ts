import type { CollectionConfig } from 'payload'
import { isLoggedIn, isStaff } from '../lib/access'

export const Stores: CollectionConfig = {
  slug: 'stores',
  labels: { singular: 'Loja', plural: 'Lojas' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'website', 'kind'], group: 'Preços e afiliados' },
  access: { read: () => true, create: isLoggedIn, update: isStaff, delete: isStaff },
  fields: [
    { name: 'name', label: 'Nome', type: 'text', required: true, unique: true },
    { name: 'website', label: 'Site', type: 'text' },
    {
      name: 'kind',
      label: 'Tipo',
      type: 'select',
      defaultValue: 'loja',
      options: [
        { label: 'Loja especializada', value: 'loja' },
        { label: 'Marketplace', value: 'marketplace' },
        { label: 'Varejo', value: 'varejo' },
        { label: 'Oficial', value: 'oficial' },
      ],
    },
  ],
}
