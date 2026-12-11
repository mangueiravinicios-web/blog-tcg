import type { APIRoute } from 'astro'
import { getLookups, getPosts, getSettings, postPath } from '../lib/cms'
import { richTextToMarkdown } from '../lib/richtext'
import { absolute } from '../lib/seo'
import { postToMarkdown } from './[section]/[slug].md'

export const GET: APIRoute = async () => {
  const [site, posts, lk] = await Promise.all([getSettings(), getPosts(), getLookups()])
  const selected = [...posts.filter((p) => p.evergreen), ...posts.filter((p) => !p.evergreen).slice(0, 60)]
  const body = [`# ${site.siteName} — texto completo`, '', `> ${site.description}`, '']
  for (const p of selected) body.push(postToMarkdown(p, absolute(site, postPath(p)), richTextToMarkdown(p.content, lk)), '\n---\n')
  return new Response(body.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
