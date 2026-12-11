/**
 * Agente de pauta.
 *   pnpm --filter agents news            # notícias (manhã, almoço, fim de tarde)
 *   pnpm --filter agents japan           # revelações japonesas (manhã)
 * Flags: --dry-run (não envia ao painel, imprime), --limit=2 (máx. de rascunhos por rodada)
 * Variáveis: ANTHROPIC_API_KEY, CMS_URL, CMS_AGENT_API_KEY
 */
import { createHash } from 'crypto'
import { appendFileSync } from 'fs'
import { readArticle, readSource, type FeedItem } from './fetch'
import { triage, writePost } from './claude'
import { alreadyImported, sendDraft } from './cms'
import { SOURCES } from './sources'

const arg = (name: string, def?: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? (process.argv.includes(`--${name}`) ? 'true' : def)
const job = (arg('job', 'news') as 'news' | 'japan')
const dryRun = arg('dry-run') === 'true'
const limit = Number(arg('limit', job === 'japan' ? '1' : '2'))
const maxAgeH = Number(arg('max-age', '36'))

const OFFICIAL_IMAGE_HOSTS = /(^|\.)(pokemon\.com|pokemon\.co\.jp|pokemon-card\.com|copag\.com\.br)$/
const extId = (url: string) => createHash('sha256').update(url.replace(/[?#].*$/, '')).digest('hex').slice(0, 24)
const today = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'America/Sao_Paulo' }).format(new Date())

const summary: string[] = [`## Agente de pauta · ${job} · ${today}`, '']
const log = (line: string) => {
  console.log(line)
  summary.push(line)
}

const main = async () => {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY não definida')
  if (!dryRun && !process.env.CMS_AGENT_API_KEY) throw new Error('CMS_AGENT_API_KEY não definida')

  // 1. Coleta
  const sources = SOURCES.filter((s) => s.jobs.includes(job))
  const results = await Promise.allSettled(sources.map((s) => readSource(s)))
  let items: FeedItem[] = []
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...r.value.items.slice(0, 15))
    else log(`- fonte indisponível: ${sources[i].name} (${(r.reason as Error).message})`)
  })
  const cutoff = Date.now() - maxAgeH * 3600_000
  items = items.filter((i) => !i.date || Number.isNaN(Date.parse(i.date)) || Date.parse(i.date) >= cutoff)

  // 2. Já importados?
  const ids = items.map((i) => extId(i.url))
  const seen = dryRun ? new Set<string>() : await alreadyImported(ids)
  items = items.filter((i) => !seen.has(extId(i.url)))
  log(`- ${items.length} manchetes novas de ${sources.length} fontes`)
  if (!items.length) return

  // 3. Triagem
  const decisions = await triage(items)
  const picked = decisions
    .filter((d) => d.relevant && d.sameStoryAs == null && items[d.index])
    .sort((a, b) => b.priority - a.priority || items[b.index].source.weight - items[a.index].source.weight)
    .slice(0, limit)
  log(`- ${decisions.filter((d) => d.relevant).length} relevantes, ${picked.length} viram rascunho nesta rodada`)

  // 4. Escrita e envio
  for (const d of picked) {
    const item = items[d.index]
    try {
      const article = await readArticle(item.url)
      const relatedItems = decisions.filter((x) => x.sameStoryAs === d.index).map((x) => items[x.index]).filter(Boolean).slice(0, 2)
      const related = (await Promise.allSettled(relatedItems.map((r) => readArticle(r.url))))
        .flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
      const post = await writePost({ article, related, decision: d, sourceName: item.source.name, lang: item.source.lang, today })

      let heroImage: { url: string; alt: string; credit: string } | undefined
      if (article.image) {
        try {
          if (OFFICIAL_IMAGE_HOSTS.test(new URL(article.image).hostname)) {
            heroImage = { url: article.image, alt: post.title, credit: 'Divulgação/The Pokémon Company' }
          }
        } catch {}
      }

      const draft = {
        externalId: extId(item.url),
        title: post.title,
        seoTitle: post.seoTitle,
        dek: post.dek,
        format: d.format,
        category: d.category,
        tags: post.tags,
        markdown: post.markdown,
        sources: post.sources,
        isRumor: d.isRumor,
        faq: post.faq,
        verdict: post.verdict,
        topCut: post.topCut,
        heroImage,
        agentNotes: [
          post.agentNotes,
          `Pauta: ${item.source.name} — ${item.url}`,
          heroImage ? '' : 'Sem imagem oficial: escolher imagem de destaque com crédito.',
          ...related.map((r) => `Fonte extra: ${r.url}`),
        ].filter(Boolean).join('\n'),
      }

      if (dryRun) {
        console.log(JSON.stringify(draft, null, 2))
        log(`- (simulação) ${post.title}`)
      } else {
        const r = await sendDraft(draft)
        log(r?.ok ? `- ✓ ${r.status === 'created' ? 'rascunho criado' : 'já existia'}: [${post.title}](${r.adminUrl})` : `- ✗ ${post.title}: ${r?.error}`)
      }
    } catch (e) {
      log(`- ✗ falha em "${item.title}": ${(e as Error).message}`)
    }
  }
}

main()
  .catch((e) => {
    log(`- erro geral: ${(e as Error).message}`)
    process.exitCode = 1
  })
  .finally(() => {
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary.join('\n') + '\n')
  })
