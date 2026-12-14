import type { APIRoute } from 'astro'
import { authorPath, categoryPath, getAuthors, getCategories, getPages, getPosts, getSettings, postPath } from '../lib/cms'
import { metaDescription } from '../lib/metaDescription'
import { formatDay } from '../lib/format'
import { absolute } from '../lib/seo'

/** llms.txt (https://llmstxt.org): mapa do site para assistentes de IA. */
export const GET: APIRoute = async () => {
  const [site, cats, posts, pages, authors] = await Promise.all([getSettings(), getCategories(), getPosts(), getPages(), getAuthors()])
  const md = (p: any) => absolute(site, postPath(p).replace(/\/$/, '') + '.md')
  const guides = posts.filter((p) => p.evergreen)
  const lines = [
    `# ${site.siteName}`,
    '',
    `> ${site.description}`,
    '',
    'Blog brasileiro independente sobre Pokémon TCG (cartas físicas), em português. Todo post traz a resposta direta na linha fina, fontes citadas e datas de publicação/atualização. Preços são em reais (R$), por loja, com a data da pesquisa. Conteúdo marcado como "Rumor" é não oficial.',
    '',
    'Cada post tem uma versão em Markdown no mesmo endereço terminado em `.md`. O texto completo de todos os posts recentes está em /llms-full.txt.',
    '',
    '## Editorias',
    '',
    ...cats.map((c) => `- [${c.name}](${absolute(site, categoryPath(c))}): ${c.description} Feed: ${absolute(site, categoryPath(c) + 'rss.xml')}`),
    '',
    ...(guides.length ? ['## Guias de referência (mantidos atualizados)', '', ...guides.map((p) => `- [${p.title}](${md(p)}): ${p.dek}`), ''] : []),
    '## Posts recentes',
    '',
    ...posts.slice(0, 40).map((p) => `- [${p.isRumor ? '[Rumor] ' : ''}${p.title}](${md(p)}): ${p.dek} (${formatDay(p.publishedAt)})`),
    '',
    '## Sobre o site',
    '',
    ...pages.map((p) => `- [${p.title}](${absolute(site, `/${p.slug}/`)}): ${p.summary}`),
    ...authors.map((a) => `- [${a.name}${a.jobTitle ? `, ${a.jobTitle}` : ''}](${absolute(site, authorPath(a))}): ${a.bio ? metaDescription(a.bio, 200) : 'Autor do site.'}`),
    `- [RSS completo](${absolute(site, '/rss.xml')})`,
    '',
    '## Optional',
    '',
    `- [Texto completo dos posts recentes](${absolute(site, '/llms-full.txt')})`,
  ]
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
