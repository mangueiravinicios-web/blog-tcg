import type { APIRoute } from 'astro'
import { getSettings } from '../lib/cms'
import { absolute } from '../lib/seo'

// Buscadores e crawlers de IA liberados explicitamente (seção 3 do brief).
const AI_BOTS = [
  'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
  'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai',
  'PerplexityBot', 'Perplexity-User',
  'Google-Extended', 'GoogleOther', 'Applebot', 'Applebot-Extended',
  'Bingbot', 'DuckAssistBot', 'meta-externalagent', 'Amazonbot', 'MistralAI-User', 'CCBot',
]

export const GET: APIRoute = async () => {
  const site = await getSettings()
  const body = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /busca/',
    'Disallow: /ir/',
    '',
    ...AI_BOTS.flatMap((b) => [`User-agent: ${b}`, 'Allow: /', 'Disallow: /ir/', '']),
    `Sitemap: ${absolute(site, '/sitemap-index.xml')}`,
    `Sitemap: ${absolute(site, '/sitemap-news.xml')}`,
    '',
    `# Guia para assistentes de IA: ${absolute(site, '/llms.txt')}`,
  ].join('\n')
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
