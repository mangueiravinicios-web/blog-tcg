import type { APIRoute } from 'astro'
import { categoryPath, getCategories, getPosts, getSettings } from '../../lib/cms'
import { buildFeed } from '../../lib/feeds'

export async function getStaticPaths() {
  return (await getCategories()).map((c) => ({ params: { section: c.slug }, props: { category: c } }))
}

export const GET: APIRoute = async ({ props }) => {
  const c = (props as any).category
  const [site, posts] = await Promise.all([getSettings(), getPosts()])
  return buildFeed(posts.filter((p) => p.category.id === c.id), `${site.siteName} — ${c.name}`, c.description, `${categoryPath(c)}rss.xml`)
}
