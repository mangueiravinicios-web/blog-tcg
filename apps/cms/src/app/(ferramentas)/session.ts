import config from '@payload-config'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createLocalReq, getPayload } from 'payload'

/** Usuário logado no painel (cookie). Sem login, manda para o login e volta. */
export const requireUser = async (back: string) => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user) redirect(`/entrar?back=${encodeURIComponent(back)}`)
  const req = await createLocalReq({ user }, payload)
  return { payload, user, req }
}
