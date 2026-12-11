/**
 * Cliente mínimo da API do Buffer (GraphQL em https://api.buffer.com).
 * Plano grátis: 1 chave, 150 req/15 min, 600/dia — sobra muito para um blog.
 * Docs: https://developers.buffer.com
 */

const API = process.env.BUFFER_API_URL || 'https://api.buffer.com'
const UPLOADS = process.env.BUFFER_UPLOADS_URL || 'https://uploads.buffer.com/uploads/url'

export type BufferService = 'twitter' | 'threads' | 'instagram'
export type BufferChannel = { id: string; name: string; service: string }

const key = () => {
  const k = process.env.BUFFER_API_KEY
  if (!k) throw new Error('BUFFER_API_KEY não configurada')
  return k
}

export const gql = async <T = any>(query: string, variables?: Record<string, unknown>): Promise<T> => {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key()}` },
    body: JSON.stringify({ query, variables }),
  })
  const json = (await res.json().catch(() => ({}))) as any
  if (!res.ok || json.errors?.length) {
    throw new Error(`Buffer ${res.status}: ${json.errors?.map((e: any) => e.message).join('; ') || res.statusText}`)
  }
  return json.data as T
}

export const getOrganizations = async () =>
  (await gql<{ account: { organizations: { id: string; name: string }[] } }>(
    `query { account { organizations { id name } } }`,
  )).account.organizations

export const getOrganizationId = async () => process.env.BUFFER_ORG_ID || (await getOrganizations())[0]?.id

export const getChannels = async (organizationId: string) =>
  (await gql<{ channels: BufferChannel[] }>(
    `query Channels($input: ChannelsInput!) { channels(input: $input) { id name service } }`,
    { input: { organizationId } },
  )).channels

/**
 * Canais por rede. Usa BUFFER_CHANNEL_X / _THREADS / _INSTAGRAM se existirem;
 * senão pega o primeiro canal conectado de cada rede.
 */
export const resolveChannels = async (organizationId: string) => {
  const env: Record<BufferService, string | undefined> = {
    twitter: process.env.BUFFER_CHANNEL_X,
    threads: process.env.BUFFER_CHANNEL_THREADS,
    instagram: process.env.BUFFER_CHANNEL_INSTAGRAM,
  }
  const needLookup = Object.values(env).some((v) => !v)
  const list = needLookup ? await getChannels(organizationId) : []
  const pick = (s: BufferService) => env[s] || list.find((c) => c.service === s)?.id
  return { twitter: pick('twitter'), threads: pick('threads'), instagram: pick('instagram') }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Manda o Buffer baixar uma imagem pública e devolve o id do arquivo dele. */
export const uploadImageFromUrl = async (url: string, name: string, organizationId: string) => {
  const res = await fetch(UPLOADS, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key()}`, Prefer: 'wait=50' },
    body: JSON.stringify({ url, metadata: { name, organizationId } }),
  })
  const body = (await res.json().catch(() => ({}))) as any
  if (res.status === 200 && body.id) return body.id as string
  if (res.status !== 202 || !body.id) throw new Error(`upload da imagem ${res.status}: ${body.error ?? res.statusText}`)

  // Ainda baixando: consulta o status (5 s, 10 s, 20 s…)
  let wait = 5000
  for (let i = 0; i < 5; i++) {
    await sleep(wait)
    const data = await gql<{ assets: { edges: { node: { id: string; status: string } }[] } }>(
      `query Assets($input: AssetsInput!) { assets(input: $input) { edges { node { id status } } } }`,
      { input: { organizationId, ids: [body.id] } },
    )
    const status = data.assets.edges[0]?.node.status
    if (status === 'ready') return body.id as string
    if (status === 'failed') throw new Error('o Buffer não conseguiu processar a imagem')
    wait = Math.min(wait * 2, 30000)
  }
  throw new Error('a imagem demorou demais no Buffer')
}

export type CreatePostInput = {
  channelId: string
  text: string
  imageId?: string
  service: BufferService
  mode: 'shareNow' | 'addToQueue'
}

export const createPost = async ({ channelId, text, imageId, service, mode }: CreatePostInput) => {
  const input: Record<string, unknown> = {
    channelId,
    text,
    schedulingType: 'automatic',
    mode,
    ...(imageId ? { assets: [{ image: { id: imageId } }] } : {}),
    ...(service === 'instagram' ? { metadata: { instagram: { type: 'post', shouldShareToFeed: true } } } : {}),
  }
  const data = await gql<{ createPost: { post?: { id: string }; message?: string } }>(
    `mutation CreatePost($input: CreatePostInput!) {
      createPost(input: $input) {
        ... on PostActionSuccess { post { id } }
        ... on MutationError { message }
      }
    }`,
    { input },
  )
  if (!data.createPost?.post?.id) throw new Error(data.createPost?.message || 'o Buffer recusou o post')
  return data.createPost.post.id
}
