import type { GlobalConfig } from 'payload'
import { isAdmin } from '../lib/access'
import { requestSiteRebuild } from '../lib/rebuild'

export const Affiliates: GlobalConfig = {
  slug: 'affiliates',
  label: 'Afiliados',
  admin: { group: 'Preços e afiliados' },
  access: { read: () => true, update: isAdmin },
  hooks: { afterChange: [({ doc, req }) => (requestSiteRebuild(req, 'Afiliados'), doc)] },
  fields: [
    {
      name: 'disclosure',
      label: 'Frase de divulgação',
      type: 'textarea',
      required: true,
      defaultValue:
        'Alguns links desta página são de afiliados: se você comprar por eles, o blog pode receber uma comissão, sem custo extra para você. Isso não muda nossas opiniões nem a ordem dos preços.',
      admin: { description: 'Exibida discretamente onde houver link de afiliado (exigência da Amazon Associados).' },
    },
    {
      name: 'amazonTag',
      label: 'Tag da Amazon Associados (ex.: nocautetcg-20)',
      type: 'text',
      admin: { description: 'Aplicada automaticamente em qualquer link amazon.com.br sem tag.' },
    },
    {
      name: 'rules',
      label: 'Regras de parâmetro por domínio',
      type: 'array',
      admin: { description: 'Para outros programas que funcionam por parâmetro na URL.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'domain', label: 'Domínio contém', type: 'text', required: true, admin: { width: '40%' } },
            { name: 'param', label: 'Parâmetro', type: 'text', required: true, admin: { width: '30%' } },
            { name: 'value', label: 'Valor', type: 'text', required: true, admin: { width: '30%' } },
          ],
        },
      ],
    },
  ],
}
