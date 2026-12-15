import type { PayloadRequest } from 'payload'

/**
 * Builds do site público (Astro na Netlify): cada deploy de produção custa 15 créditos.
 * Rotina normal: NÃO dispara na hora. A função agendada `site-build` (dias úteis, 18h de Brasília)
 * olha o banco e faz UM build com tudo o que mudou no dia.
 * Exceção (notícia urgente / correção crítica): `fireSiteBuild` direto, pelo comando /publicarsite no Telegram.
 */
export const requestSiteRebuild = (req: PayloadRequest, reason: string) => {
  req.payload.logger.info(`[rebuild] na fila do build diário (18h, dias úteis): ${reason}`)
}

export const fireSiteBuild = async (reason: string) => {
  const hook = process.env.WEB_BUILD_HOOK_URL
  if (!hook) return { ok: false, status: 0 }
  const url = `${hook}${hook.includes('?') ? '&' : '?'}trigger_title=${encodeURIComponent(reason.slice(0, 120))}`
  const res = await fetch(url, { method: 'POST' })
  return { ok: res.ok, status: res.status }
}
