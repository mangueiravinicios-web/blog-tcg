import { postgresAdapter } from '@payloadcms/db-postgres'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { s3Storage } from '@payloadcms/storage-s3'
import { pt } from '@payloadcms/translations/languages/pt'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { AffiliateLinks } from './collections/AffiliateLinks'
import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Leads } from './collections/Leads'
import { AgentInbox } from './collections/AgentInbox'
import { leadsBulk } from './endpoints/leads'
import { inboxProcess } from './endpoints/inbox'
import { telegramDigest, telegramWebhook } from './endpoints/telegram'
import { ensureWebhook } from './lib/telegram'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { SocialShares } from './collections/SocialShares'
import { Stores } from './collections/Stores'
import { Tags } from './collections/Tags'
import { Users } from './collections/Users'
import { importCheck, importDrafts } from './endpoints/importDrafts'
import { publishDue } from './endpoints/publishDue'
import { retryCovers } from './endpoints/retryCovers'
import { socialShare } from './endpoints/socialShare'
import { Affiliates } from './globals/Affiliates'
import { SiteSettings } from './globals/SiteSettings'
import { isAdmin } from './lib/access'
import { rebuildOnChange, rebuildOnDelete } from './lib/hooks'
import { publishDuePosts } from './lib/publishDue'
import { shareDuePosts } from './lib/socialShare'
import { seedIfEmpty } from './lib/seed'
import { richTextEditor } from './lexical'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const serverURL = process.env.CMS_PUBLIC_URL || 'http://localhost:3001'
const webURL = process.env.WEB_PUBLIC_URL || 'http://localhost:4321'
const isServerless = Boolean(process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)

const useS3 = Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID)

export default buildConfig({
  serverURL,
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' · Painel do blog' },
    avatar: 'default',
    dateFormat: 'dd/MM/yyyy HH:mm',
    timezones: {
      supportedTimezones: [{ label: 'Brasília (America/Sao_Paulo)', value: 'America/Sao_Paulo' }],
      defaultTimezone: 'America/Sao_Paulo',
    },
  },
  i18n: { supportedLanguages: { pt }, fallbackLanguage: 'pt' },
  cors: [webURL, serverURL],
  csrf: [webURL, serverURL],
  collections: [Posts, SocialShares, Leads, AgentInbox, Categories, Tags, Pages, Media, Stores, AffiliateLinks, Users],
  globals: [SiteSettings, Affiliates],
  endpoints: [importDrafts, importCheck, leadsBulk, inboxProcess, publishDue, socialShare, telegramWebhook, telegramDigest, retryCovers],
  editor: richTextEditor,
  secret: process.env.PAYLOAD_SECRET || '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || '', max: isServerless ? 3 : 10 },
    // Schema próprio: o blog pode dividir um projeto Supabase com outros apps sem se misturar
    schemaName: 'blog',
    // Em produção, rode migrações (pnpm payload migrate) em vez de push automático
    push: process.env.NODE_ENV !== 'production',
    prodMigrations: migrations,
  }),
  sharp,
  graphQL: { disable: true },
  upload: { limits: { fileSize: 15_000_000 } },
  plugins: [
    seoPlugin({
      collections: ['posts', 'pages'],
      uploadsCollection: 'media',
      tabbedUI: true,
      generateTitle: ({ doc }) => (doc?.title ? String(doc.title) : ''),
      generateDescription: ({ doc }) => (doc?.dek ? String(doc.dek) : (doc?.summary as string) ?? ''),
      generateImage: ({ doc }) => (doc?.heroImage as any)?.id ?? doc?.heroImage,
      fields: ({ defaultFields }) => [
        ...defaultFields,
        {
          name: 'noindex',
          label: 'Não indexar (noindex)',
          type: 'checkbox',
          defaultValue: false,
        },
      ],
    }),
    redirectsPlugin({
      collections: ['posts', 'pages'],
      overrides: {
        labels: { singular: 'Redirecionamento', plural: 'Redirecionamentos' },
        admin: { group: 'Configurações' },
        access: { read: () => true, create: isAdmin, update: isAdmin, delete: isAdmin },
        hooks: { afterChange: [rebuildOnChange('Redirecionamento')], afterDelete: [rebuildOnDelete('Redirecionamento')] },
      },
    }),
    ...(useS3
      ? [
          s3Storage({
            collections: {
              media: {
                prefix: 'media',
                // Imagens servidas direto do bucket público (CDN do Supabase), sem passar pelo painel
                ...(process.env.S3_PUBLIC_URL
                  ? {
                      disablePayloadAccessControl: true as const,
                      generateFileURL: ({ filename, prefix }: { filename: string; prefix?: string }) =>
                        `${process.env.S3_PUBLIC_URL}/${prefix ? `${prefix}/` : ''}${filename}`,
                    }
                  : {}),
              },
            },
            bucket: process.env.S3_BUCKET!,
            config: {
              endpoint: process.env.S3_ENDPOINT, // Supabase: https://<ref>.storage.supabase.co/storage/v1/s3
              region: process.env.S3_REGION || 'sa-east-1',
              forcePathStyle: true,
              credentials: {
                accessKeyId: process.env.S3_ACCESS_KEY_ID!,
                secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
              },
            },
          }),
        ]
      : []),
  ],
  onInit: async (payload) => {
    await seedIfEmpty(payload).catch((err) => payload.logger.error({ err, msg: '[seed] falhou' }))
    // Robô de revisão: liga o webhook no endereço do painel (só chama a API se mudou)
    void ensureWebhook(payload)
    // Fora de ambientes serverless (dev local, VPS) o próprio servidor publica os agendados.
    if (!isServerless && process.env.DISABLE_INTERNAL_SCHEDULER !== 'true') {
      setInterval(() => {
        publishDuePosts(payload).catch((err) => payload.logger.error({ err, msg: '[agendamento] erro' }))
      }, 60_000)
      payload.logger.info('[agendamento] verificador de posts agendados ativo (a cada 1 min)')
      if (process.env.BUFFER_API_KEY) {
        setInterval(() => {
          shareDuePosts(payload).catch((err) => payload.logger.error({ err, msg: '[redes] erro' }))
        }, 10 * 60_000)
        payload.logger.info('[redes] envio ao Buffer ativo (a cada 10 min)')
      }
    }
  },
})
