/**
 * Confere a chave do Buffer e lista as organizações e os canais conectados.
 * Uso: BUFFER_API_KEY=... pnpm --filter cms buffer:canais
 */
import 'dotenv/config'
import { getChannels, getOrganizations } from '../lib/buffer'

const LABEL: Record<string, string> = { twitter: 'X', threads: 'Threads', instagram: 'Instagram' }

const orgs = await getOrganizations()
if (!orgs.length) {
  console.log('A chave funciona, mas não há organização na conta do Buffer.')
  process.exit(1)
}
for (const org of orgs) {
  console.log(`\nOrganização: ${org.name}  (BUFFER_ORG_ID=${org.id})`)
  const channels = await getChannels(org.id)
  if (!channels.length) console.log('  nenhum canal conectado ainda')
  for (const c of channels) console.log(`  ${(LABEL[c.service] ?? c.service).padEnd(10)} ${c.name.padEnd(28)} ${c.id}`)
  const missing = ['twitter', 'threads', 'instagram'].filter((s) => !channels.some((c) => c.service === s))
  if (missing.length) console.log(`  faltam: ${missing.map((s) => LABEL[s]).join(', ')}`)
}
console.log('\nO painel usa sozinho o primeiro canal de cada rede. Só preencha BUFFER_CHANNEL_X/_THREADS/_INSTAGRAM se tiver mais de um.')
