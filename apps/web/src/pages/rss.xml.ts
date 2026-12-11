import type { APIRoute } from 'astro'
import { getPosts, getSettings } from '../lib/cms'
import { buildFeed } from '../lib/feeds'

export const GET: APIRoute = async () => {
  const [site, posts] = await Promise.all([getSettings(), getPosts()])
  return buildFeed(posts, site.siteName, site.description, '/rss.xml')
}
