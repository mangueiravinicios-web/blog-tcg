import config from '@payload-config'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'

export const dynamic = 'force-dynamic'

async function entrar(formData: FormData) {
  'use server'
  const payload = await getPayload({ config })
  const back = String(formData.get('back') || '/pautas')
  const safeBack = back.startsWith('/') && !back.startsWith('//') ? back : '/pautas'
  try {
    const res = await payload.login({
      collection: 'users',
      data: { email: String(formData.get('email')), password: String(formData.get('password')) },
    })
    if (!res.token) throw new Error('sem token')
    ;(await cookies()).set(`${payload.config.cookiePrefix}-token`, res.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    })
  } catch {
    redirect(`/entrar?erro=1&back=${encodeURIComponent(safeBack)}`)
  }
  redirect(safeBack)
}

export default async function Entrar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  return (
    <>
      <h1>Entrar</h1>
      <p className="sub">Acesso às ferramentas de pauta (pessoas e agentes).</p>
      {sp.erro && <p className="err">E-mail ou senha incorretos.</p>}
      <form action={entrar}>
        <input type="hidden" name="back" value={sp.back ?? '/pautas'} />
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
        <label htmlFor="password">Senha</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <button type="submit">Entrar</button>
      </form>
    </>
  )
}
