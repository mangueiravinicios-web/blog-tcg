import type { APIRoute } from 'astro'
import { getPosts, getSettings } from '../../../lib/cms'
import { coverPng } from '../../../lib/cover'

export async function getStaticPaths() {
  return (await getPosts()).map((post) => ({ params: { section: post.category.slug, slug: post.slug }, props: { post } }))
}

export const GET: APIRoute = async ({ props }) => {
  const png = await coverPng((props as any).post, await getSettings())
  return new Response(png, { headers: { 'Content-Type': 'image/png' } })
}
