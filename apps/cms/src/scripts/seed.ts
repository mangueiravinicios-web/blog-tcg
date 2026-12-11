/**
 * Popula o banco com a estrutura inicial (idempotente).
 *   SEED_ADMIN_EMAIL=voce@email.com SEED_ADMIN_PASSWORD=... pnpm seed
 */
import { getPayload } from 'payload'
import config from '@payload-config'
import { runSeed } from '../lib/seed'

const payload = await getPayload({ config })
await runSeed(payload, {
  email: process.env.SEED_ADMIN_EMAIL ?? 'admin@exemplo.com',
  password: process.env.SEED_ADMIN_PASSWORD ?? 'troque-esta-senha',
  agentApiKey: process.env.SEED_AGENT_API_KEY,
  siteUrl: process.env.WEB_PUBLIC_URL,
})
process.exit(0)
