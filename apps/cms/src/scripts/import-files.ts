/**
 * Importa rascunhos a partir de arquivos .md com frontmatter (mesmos campos da API).
 *   pnpm import ./rascunhos            (todos os .md da pasta)
 *   pnpm import ./rascunhos/post.md
 * Arquivos importados com sucesso são movidos para <pasta>/importados/.
 */
import { getPayload } from 'payload'
import config from '@payload-config'
import { promises as fs } from 'fs'
import path from 'path'
import { importPost } from '../lib/importPost'
import { parseMarkdownFile } from '../lib/parseMarkdownFile'

const target = process.argv.slice(2).find((a) => !a.startsWith('-')) ?? './rascunhos'
const payload = await getPayload({ config })

const stat = await fs.stat(target)
const files = stat.isDirectory()
  ? (await fs.readdir(target)).filter((f) => f.endsWith('.md')).map((f) => path.join(target, f))
  : [target]

if (!files.length) payload.logger.info(`Nenhum .md em ${target}`)

for (const file of files) {
  try {
    const input = parseMarkdownFile(await fs.readFile(file, 'utf8'))
    const res = await importPost(payload, { payload, user: null, context: {} } as any, input, 'arquivo')
    if (res.ok) {
      payload.logger.info(`${res.status === 'created' ? '✓ criado' : '= já existia'}: ${input.title} → ${res.adminUrl}`)
      const done = path.join(path.dirname(file), 'importados')
      await fs.mkdir(done, { recursive: true })
      await fs.rename(file, path.join(done, path.basename(file)))
    } else {
      payload.logger.error(`✗ ${file}: ${res.error}`)
    }
  } catch (e) {
    payload.logger.error(`✗ ${file}: ${(e as Error).message}`)
  }
}
process.exit(0)
