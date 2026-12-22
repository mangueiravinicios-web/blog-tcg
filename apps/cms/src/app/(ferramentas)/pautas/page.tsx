import { redirect } from 'next/navigation'
import { requireUser } from '../session'

export const dynamic = 'force-dynamic'

async function mudarStatus(formData: FormData) {
  'use server'
  const { payload, req } = await requireUser('/pautas')
  const id = String(formData.get('id'))
  const status = String(formData.get('status'))
  if (['producao', 'descartada', 'nova'].includes(status)) {
    await payload.update({ collection: 'leads', id, req, data: { status } as any })
  }
  redirect('/pautas')
}

const fmt = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))

export default async function Pautas() {
  const { payload, req } = await requireUser('/pautas')
  const { docs } = await payload.find({
    collection: 'leads',
    where: { status: { in: ['nova', 'producao'] } },
    sort: '-priority,-createdAt',
    limit: 60,
    depth: 0,
    req,
  })
  return (
    <>
      <h1>Pautas</h1>
      <p className="sub">
        {docs.length} na fila. Pautas com ✏️ são ajustes pedidos pelo dono: faça primeiro. Ao escrever uma, clique em <strong>Pegar</strong>; depois cole o texto em <a href="/colar">Colar rascunho</a> informando o ID.
      </p>
      <table>
        <thead>
          <tr><th>ID</th><th>Manchete</th><th>Fonte</th><th>Entrou</th><th>Status</th><th /></tr>
        </thead>
        <tbody>
          {docs.map((d: any) => (
            <tr key={d.id}>
              <td>{d.id}</td>
              <td>
                {d.priority === '3' ? '★ ' : ''}
                {d.isRumor ? '[rumor] ' : ''}
                <a href={d.url} target="_blank" rel="noopener noreferrer">{d.title}</a>
                {d.summary && <div style={{ color: '#666' }}>{d.summary}</div>}
                {typeof d.note === 'string' && d.note.startsWith('AJUSTE') && (
                  <div style={{ marginTop: 6, padding: '6px 8px', background: '#fff4e5', border: '1px solid #f0b46c', borderRadius: 6 }}>
                    <strong>✏️ {d.note}</strong>
                    <div style={{ color: '#666', fontSize: 13 }}>Reenvie em /colar com este ID de pauta: o mesmo post é atualizado.</div>
                  </div>
                )}
              </td>
              <td>{d.source ?? '—'} · {d.channel} · {d.language}</td>
              <td>{fmt(d.createdAt)}</td>
              <td>{d.status === 'producao' ? 'em produção' : 'nova'}</td>
              <td>
                <form action={mudarStatus} style={{ display: 'flex', gap: 6 }}>
                  <input type="hidden" name="id" value={d.id} />
                  <button name="status" value="producao" style={{ marginTop: 0, padding: '6px 10px' }}>Pegar</button>
                  <button name="status" value="descartada" style={{ marginTop: 0, padding: '6px 10px', background: '#777' }}>Descartar</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
