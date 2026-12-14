import type { APIRoute } from 'astro'
import { getLookups, getPosts, getSettings, postPath } from '../../lib/cms'
import { formatDay } from '../../lib/format'
import { richTextToMarkdown } from '../../lib/richtext'
import { absolute } from '../../lib/seo'
import type { Post } from '../../lib/types'

/** Versão Markdown de cada post (/editoria/slug.md) — leitura limpa para assistentes de IA. */
export async function getStaticPaths() {
  return (await getPosts()).map((post) => ({ params: { section: post.category.slug, slug: post.slug }, props: { post } }))
}

export const postToMarkdown = (p: Post, siteUrl: string, body: string) =>
  [
    `# ${p.isRumor ? '[Rumor] ' : ''}${p.title}`,
    '',
    `> ${p.dek}`,
    '',
    [
      `- Editoria: ${p.category.name}`,
      `- Publicado: ${formatDay(p.publishedAt)}`,
      `- Atualizado: ${formatDay(p.contentUpdatedAt && p.contentUpdatedAt > p.publishedAt ? p.contentUpdatedAt : p.publishedAt)}`,
      p.authors?.length ? `- Autoria: ${p.authors.map((a) => a.name).join(', ')}` : '',
      p.isRumor ? '- Status: RUMOR / VAZAMENTO (não oficial)' : '',
      `- URL: ${siteUrl}`,
    ].filter(Boolean).join('\n'),
    '',
    body,
    p.faq?.length ? `\n## Perguntas frequentes\n\n${p.faq.map((f) => `**${f.question}**\n${f.answer}`).join('\n\n')}` : '',
    p.sources?.length ? `\n## Fontes\n\n${p.sources.map((s) => `- ${s.url ? `[${s.name}](${s.url})` : s.name}`).join('\n')}` : '',
  ].join('\n')

export const GET: APIRoute = async ({ props }) => {
  const post = (props as any).post as Post
  const [site, lk] = await Promise.all([getSettings(), getLookups()])
  const md = postToMarkdown(post, absolute(site, postPath(post)), richTextToMarkdown(post.content, lk))
  return new Response(md, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } })
}
