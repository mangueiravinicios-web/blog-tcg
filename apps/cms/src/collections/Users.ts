import type { CollectionConfig } from 'payload'
import { hasRole, isAdmin, isAdminField } from '../lib/access'
import { slugifyField } from '../lib/slugify'
import { slugField } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Pessoa', plural: 'Pessoas e agentes' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'roles', 'showAsAuthor'],
    group: 'Configurações',
  },
  auth: {
    useAPIKey: true, // agentes de IA usam chave de API
    tokenExpiration: 60 * 60 * 24 * 7,
  },
  access: {
    // Autores aparecem no site (página de autor = sinal de E-E-A-T)
    read: ({ req }) => {
      if (req.user) return true
      return { showAsAuthor: { equals: true } }
    },
    create: isAdmin,
    delete: isAdmin,
    update: ({ req, id }) => hasRole(req, 'admin') || req.user?.id === id,
    admin: ({ req }) => hasRole(req, 'admin', 'editor'),
  },
  fields: [
    { name: 'name', label: 'Nome', type: 'text', required: true },
    slugField({ useAsSlug: 'name', slugify: slugifyField }),
    {
      name: 'roles',
      label: 'Papéis',
      type: 'select',
      hasMany: true,
      defaultValue: ['editor'],
      required: true,
      saveToJWT: true,
      access: { update: isAdminField },
      options: [
        { label: 'Administrador (aprova e publica)', value: 'admin' },
        { label: 'Editor (escreve e envia para revisão)', value: 'editor' },
        { label: 'Agente de IA (só cria rascunhos via API)', value: 'agent' },
      ],
    },
    {
      name: 'showAsAuthor',
      label: 'Exibir como autor no site',
      type: 'checkbox',
      defaultValue: true,
    },
    { name: 'jobTitle', label: 'Função (ex.: Editor-chefe)', type: 'text' },
    { name: 'bio', label: 'Bio', type: 'textarea', admin: { description: 'Experiência com TCG, desde quando joga/coleciona. Aparece na página de autor.' } },
    { name: 'avatar', label: 'Foto', type: 'upload', relationTo: 'media' },
    {
      name: 'links',
      label: 'Perfis (YouTube, Instagram, X…)',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', required: true },
        { name: 'url', type: 'text', required: true },
      ],
    },
  ],
}
