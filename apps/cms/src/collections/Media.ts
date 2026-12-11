import type { CollectionConfig } from 'payload'
import { isLoggedIn } from '../lib/access'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'Imagem', plural: 'Imagens' },
  admin: { group: 'Conteúdo', defaultColumns: ['filename', 'alt', 'credit', 'updatedAt'] },
  access: {
    read: () => true,
    create: isLoggedIn,
    update: isLoggedIn,
    delete: isLoggedIn,
  },
  fields: [
    {
      name: 'alt',
      label: 'Texto alternativo',
      type: 'text',
      required: true,
      admin: { description: 'Descreva a imagem (acessibilidade e Google Imagens).' },
    },
    {
      name: 'credit',
      label: 'Crédito',
      type: 'text',
      admin: { description: 'Ex.: "Divulgação/The Pokémon Company". Obrigatório para imagens oficiais.' },
    },
    { name: 'creditUrl', label: 'Link do crédito', type: 'text' },
  ],
  upload: {
    mimeTypes: ['image/*'],
    focalPoint: true,
    formatOptions: { format: 'webp', options: { quality: 82 } },
    resizeOptions: { width: 2400, withoutEnlargement: true },
    imageSizes: [
      { name: 'thumb', width: 480, formatOptions: { format: 'webp', options: { quality: 78 } } },
      { name: 'card', width: 800, formatOptions: { format: 'webp', options: { quality: 80 } } },
      { name: 'content', width: 1200, formatOptions: { format: 'webp', options: { quality: 82 } } },
      { name: 'wide', width: 1800, formatOptions: { format: 'webp', options: { quality: 80 } } },
      // Open Graph exige JPEG/PNG para máxima compatibilidade (WhatsApp, X)
      { name: 'og', width: 1200, height: 630, position: 'centre', formatOptions: { format: 'jpeg', options: { quality: 82 } } },
    ],
    adminThumbnail: 'thumb',
  },
}
