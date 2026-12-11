const CMS = (process.env.CMS_URL ?? 'http://localhost:3001').replace(/\/$/, '')
const KEY = process.env.CMS_AGENT_API_KEY ?? ''
const auth = { Authorization: `users API-Key ${KEY}` }

/** Quais destes IDs externos já viraram rascunho (evita gastar Claude de novo). */
export const alreadyImported = async (externalIds: string[]): Promise<Set<string>> => {
  if (!externalIds.length) return new Set()
  const res = await fetch(`${CMS}/api/import/check`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ externalIds }),
  })
  if (!res.ok) throw new Error(`check falhou: ${res.status} ${await res.text()}`)
  return new Set(((await res.json()) as { existing: string[] }).existing)
}

export const sendDraft = async (post: Record<string, unknown>) => {
  const res = await fetch(`${CMS}/api/import`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify(post),
  })
  const body = (await res.json().catch(() => ({}))) as any
  if (!res.ok && res.status !== 207) throw new Error(`import falhou: ${res.status} ${JSON.stringify(body)}`)
  return body.results?.[0]
}
