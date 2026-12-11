import type { Block, Field } from 'payload'

const linkFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'affiliateLink',
        label: 'Link de afiliado (preferível)',
        type: 'relationship',
        relationTo: 'affiliate-links',
        admin: { width: '50%' },
      },
      {
        name: 'url',
        label: 'ou URL direta',
        type: 'text',
        admin: { width: '50%', description: 'Tags de afiliado globais são aplicadas automaticamente.' },
      },
    ],
  },
]

export const PriceTable: Block = {
  slug: 'priceTable',
  labels: { singular: 'Tabela de preços (BR)', plural: 'Tabelas de preços' },
  interfaceName: 'PriceTableBlock',
  fields: [
    { name: 'title', label: 'Título', type: 'text', defaultValue: 'Preços no Brasil' },
    {
      type: 'row',
      fields: [
        {
          name: 'surveyDate',
          label: 'Data da pesquisa',
          type: 'date',
          required: true,
          defaultValue: () => new Date().toISOString(),
          admin: { width: '50%', date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } },
        },
        { name: 'product', label: 'Produto', type: 'text', admin: { width: '50%' } },
      ],
    },
    {
      name: 'offers',
      label: 'Ofertas',
      type: 'array',
      minRows: 1,
      required: true,
      admin: { initCollapsed: false },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'store', label: 'Loja', type: 'relationship', relationTo: 'stores', required: true, admin: { width: '40%' } },
            { name: 'price', label: 'Preço (R$)', type: 'number', required: true, min: 0, admin: { width: '20%', step: 0.01 } },
            { name: 'note', label: 'Obs. (ex.: no Pix)', type: 'text', admin: { width: '20%' } },
            {
              name: 'availability',
              label: 'Disponibilidade',
              type: 'select',
              defaultValue: 'em-estoque',
              admin: { width: '20%' },
              options: [
                { label: 'Em estoque', value: 'em-estoque' },
                { label: 'Pré-venda', value: 'pre-venda' },
                { label: 'Esgotado', value: 'esgotado' },
              ],
            },
          ],
        },
        ...linkFields,
      ],
    },
    { name: 'footnote', label: 'Nota de rodapé', type: 'text', admin: { description: 'Ex.: "Preços sem frete, consultados às 10h."' } },
  ],
}

export const WhereToBuy: Block = {
  slug: 'whereToBuy',
  labels: { singular: 'Caixa “Onde comprar”', plural: 'Caixas “Onde comprar”' },
  interfaceName: 'WhereToBuyBlock',
  fields: [
    { name: 'title', label: 'Título', type: 'text', defaultValue: 'Onde comprar' },
    {
      name: 'items',
      label: 'Lojas',
      type: 'array',
      minRows: 1,
      maxRows: 5,
      required: true,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'store', label: 'Loja', type: 'relationship', relationTo: 'stores', required: true, admin: { width: '50%' } },
            { name: 'price', label: 'Preço (R$, opcional)', type: 'number', admin: { width: '25%', step: 0.01 } },
            { name: 'note', label: 'Obs.', type: 'text', admin: { width: '25%' } },
          ],
        },
        ...linkFields,
      ],
    },
  ],
}

export const Verdict: Block = {
  slug: 'verdict',
  labels: { singular: 'Veredito', plural: 'Vereditos' },
  interfaceName: 'VerdictBlock',
  fields: [
    {
      name: 'items',
      label: 'Vereditos',
      type: 'array',
      minRows: 1,
      required: true,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'audience', label: 'Para quem', type: 'text', required: true, defaultValue: 'Jogador', admin: { width: '30%' } },
            {
              name: 'rating',
              label: 'Nota',
              type: 'select',
              required: true,
              defaultValue: 'vale',
              admin: { width: '30%' },
              options: [
                { label: 'Vale a pena', value: 'vale' },
                { label: 'Depende', value: 'depende' },
                { label: 'Não vale', value: 'nao-vale' },
                { label: 'Preço abusivo', value: 'abusivo' },
              ],
            },
          ],
        },
        { name: 'text', label: 'Justificativa', type: 'textarea', required: true },
      ],
    },
  ],
}

export const Callout: Block = {
  slug: 'callout',
  labels: { singular: 'Destaque', plural: 'Destaques' },
  interfaceName: 'CalloutBlock',
  fields: [
    {
      name: 'kind',
      label: 'Tipo',
      type: 'select',
      defaultValue: 'info',
      options: [
        { label: 'Informação', value: 'info' },
        { label: 'Atenção', value: 'atencao' },
        { label: 'Rumor/vazamento', value: 'rumor' },
        { label: 'Atualização', value: 'atualizacao' },
      ],
    },
    { name: 'title', label: 'Título (opcional)', type: 'text' },
    { name: 'text', label: 'Texto', type: 'textarea', required: true },
  ],
}

export const Decklist: Block = {
  slug: 'decklist',
  labels: { singular: 'Decklist', plural: 'Decklists' },
  interfaceName: 'DecklistBlock',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', label: 'Nome do deck', type: 'text', required: true, admin: { width: '40%' } },
        { name: 'player', label: 'Jogador(a)', type: 'text', admin: { width: '30%' } },
        { name: 'placement', label: 'Colocação', type: 'text', admin: { width: '30%' } },
      ],
    },
    {
      name: 'list',
      label: 'Lista (formato de exportação do TCG Live)',
      type: 'textarea',
      required: true,
      admin: { rows: 14, description: 'Cole a lista exportada: "Pokémon: 12", "4 Dreepy TWM 128"…' },
    },
    { name: 'sourceUrl', label: 'Fonte (Limitless etc.)', type: 'text' },
  ],
}

export const TopCut: Block = {
  slug: 'topCut',
  labels: { singular: 'Classificação (Top 8/16)', plural: 'Classificações' },
  interfaceName: 'TopCutBlock',
  fields: [
    { name: 'title', label: 'Título', type: 'text', defaultValue: 'Top 8' },
    {
      name: 'rows',
      label: 'Linhas',
      type: 'array',
      minRows: 1,
      required: true,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'placement', label: 'Pos.', type: 'text', required: true, admin: { width: '12%' } },
            { name: 'player', label: 'Jogador(a)', type: 'text', required: true, admin: { width: '30%' } },
            { name: 'country', label: 'País', type: 'text', admin: { width: '14%' } },
            { name: 'deck', label: 'Deck', type: 'text', required: true, admin: { width: '30%' } },
            { name: 'url', label: 'Lista', type: 'text', admin: { width: '14%' } },
          ],
        },
      ],
    },
    { name: 'sourceUrl', label: 'Fonte dos dados', type: 'text' },
  ],
}

export const YouTube: Block = {
  slug: 'youtube',
  labels: { singular: 'Vídeo do YouTube', plural: 'Vídeos do YouTube' },
  interfaceName: 'YouTubeBlock',
  fields: [
    { name: 'url', label: 'URL do vídeo', type: 'text', required: true },
    { name: 'title', label: 'Título do vídeo', type: 'text', required: true },
  ],
}

export const CardValue: Block = {
  slug: 'cardValue',
  labels: { singular: 'Valor das avulsas (selado x aberto)', plural: 'Valores das avulsas' },
  interfaceName: 'CardValueBlock',
  fields: [
    { name: 'title', label: 'Título', type: 'text', defaultValue: 'Vale mais fechado ou aberto?' },
    {
      type: 'row',
      fields: [
        { name: 'productPrice', label: 'Preço do produto (R$, menor encontrado)', type: 'number', admin: { width: '33%', step: 0.01 } },
        {
          name: 'surveyDate',
          label: 'Data da pesquisa',
          type: 'date',
          defaultValue: () => new Date().toISOString(),
          admin: { width: '33%', date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } },
        },
        { name: 'priceSource', label: 'Fonte dos preços avulsos', type: 'text', defaultValue: 'Liga Pokémon e MYP Cards', admin: { width: '34%' } },
      ],
    },
    {
      name: 'cards',
      label: 'Cartas que mais valem',
      type: 'array',
      minRows: 1,
      required: true,
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', label: 'Carta', type: 'text', required: true, admin: { width: '50%' } },
            { name: 'qty', label: 'Qtd.', type: 'number', defaultValue: 1, min: 1, admin: { width: '10%' } },
            { name: 'unitPrice', label: 'Liga Pokémon (R$, unid.)', type: 'number', admin: { width: '20%', step: 0.01, description: 'Base do cálculo. Vazio = a pesquisar' } },
            { name: 'mypPrice', label: 'MYP Cards (R$, unid.)', type: 'number', admin: { width: '20%', step: 0.01 } },
          ],
        },
      ],
    },
    { name: 'note', label: 'Conclusão (uma frase)', type: 'text' },
  ],
}

export const contentBlocks = [PriceTable, CardValue, WhereToBuy, Verdict, Callout, TopCut, Decklist, YouTube]
