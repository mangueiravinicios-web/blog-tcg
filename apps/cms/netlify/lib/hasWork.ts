import pg from 'pg'

/**
 * Consulta barata no banco antes de acordar o painel: as rotinas de 5/10 min só chamam
 * o painel (que leva ~1 s para subir) quando existe trabalho. Sem banco configurado, chama sempre.
 */
export const pendingWork = async () => {
  const url = process.env.DATABASE_URL
  if (!url) return null
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000, ssl: url.includes('localhost') ? undefined : { rejectUnauthorized: false } })
  try {
    await client.connect()
    const { rows } = await client.query(`select
      (select count(*) from blog.agent_inbox where status = 'pendente')::int as inbox,
      (select count(*) from blog._posts_v where latest and version_editorial_status = 'agendado' and version_scheduled_for <= now())::int as due,
      (select count(*) from blog.posts p where p._status = 'published' and p.published_at > now() - interval '30 hours' and not exists (select 1 from blog.social_shares s where s.post_id = p.id and s.status <> 'parcial'))::int as share`)
    return rows[0] as { inbox: number; due: number; share: number }
  } catch (err) {
    console.log('[tick] consulta ao banco falhou, chamando o painel mesmo assim:', (err as Error).message)
    return null
  } finally {
    await client.end().catch(() => {})
  }
}
