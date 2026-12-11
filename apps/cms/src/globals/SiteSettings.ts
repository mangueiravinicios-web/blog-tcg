import type { GlobalConfig } from 'payload'
import { isAdmin } from '../lib/access'
import { requestSiteRebuild } from '../lib/rebuild'

const hex = (v: unknown) => (!v || /^#[0-9a-fA-F]{6}$/.test(String(v)) ? true : 'Use o formato #RRGGBB')

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  label: 'Identidade do site',
  admin: { group: 'Configurações' },
  access: { read: () => true, update: isAdmin },
  hooks: { afterChange: [({ doc, req }) => (requestSiteRebuild(req, 'Identidade do site'), doc)] },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Marca',
          fields: [
            { name: 'siteName', label: 'Nome do site', type: 'text', required: true, defaultValue: 'Nocaute TCG' },
            { name: 'tagline', label: 'Slogan', type: 'text', defaultValue: 'Notícias de Pokémon TCG para quem joga e coleciona no Brasil' },
            {
              name: 'description',
              label: 'Descrição',
              type: 'textarea',
              required: true,
              defaultValue:
                'Notícias de Pokémon TCG no Brasil: lançamentos com preços em reais por loja, resultados e meta do competitivo, mercado e colecionismo, e guias práticos.',
              admin: { description: 'Usada na home, Open Graph, dados Organization e llms.txt.' },
            },
            { name: 'siteUrl', label: 'URL pública do site', type: 'text', required: true, defaultValue: 'https://nocautetcg.com.br' },
            { name: 'logo', label: 'Logo (SVG ou PNG)', type: 'upload', relationTo: 'media' },
            { name: 'defaultOgImage', label: 'Imagem padrão de compartilhamento (1200×630)', type: 'upload', relationTo: 'media' },
            {
              type: 'row',
              fields: [
                { name: 'accentColor', label: 'Cor de destaque (modo claro)', type: 'text', defaultValue: '#D6402B', validate: hex, admin: { width: '50%' } },
                { name: 'accentColorDark', label: 'Cor de destaque (modo escuro)', type: 'text', defaultValue: '#FF7A5C', validate: hex, admin: { width: '50%' } },
              ],
            },
            { name: 'foundingYear', label: 'Ano de fundação', type: 'number', defaultValue: 2026 },
            { name: 'contactEmail', label: 'E-mail de contato', type: 'email' },
          ],
        },
        {
          label: 'Redes sociais',
          fields: [
            {
              name: 'socials',
              label: 'Perfis',
              type: 'array',
              admin: { description: 'Entram no rodapé e no "sameAs" dos dados estruturados.' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'network',
                      label: 'Rede',
                      type: 'select',
                      required: true,
                      admin: { width: '30%' },
                      options: ['instagram', 'x', 'youtube', 'tiktok', 'threads', 'bluesky', 'whatsapp', 'discord'].map((v) => ({ label: v, value: v })),
                    },
                    { name: 'url', label: 'URL', type: 'text', required: true, admin: { width: '70%' } },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Integrações',
          fields: [
            { name: 'gaMeasurementId', label: 'Google Analytics 4 (G-XXXXXXX)', type: 'text' },
            { name: 'searchConsoleToken', label: 'Verificação do Search Console (conteúdo da meta tag)', type: 'text' },
            { name: 'bingVerification', label: 'Verificação do Bing Webmaster', type: 'text' },
            {
              name: 'adsenseClient',
              label: 'AdSense (ca-pub-…) — deixe vazio até ter tráfego',
              type: 'text',
              admin: { description: 'Só carrega o script se preenchido. Nenhum espaço de anúncio é criado automaticamente.' },
            },
          ],
        },
      ],
    },
  ],
}
