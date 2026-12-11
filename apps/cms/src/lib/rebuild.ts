import type { PayloadRequest } from 'payload'

let timer: NodeJS.Timeout | null = null

/**
 * Pede um novo build do site público (Astro na Netlify) via build hook.
 * Agrupa várias alterações seguidas num único build (debounce de 20s em processo;
 * a Netlify também descarta builds duplicados na fila).
 */
export const requestSiteRebuild = (req: PayloadRequest, reason: string) => {
  const hook = process.env.WEB_BUILD_HOOK_URL
  if (!hook) {
    req.payload.logger.info(`[rebuild] WEB_BUILD_HOOK_URL não configurado — ignorando (${reason})`)
    return
  }
  const fire = async () => {
    try {
      const url = `${hook}${hook.includes('?') ? '&' : '?'}trigger_title=${encodeURIComponent(reason.slice(0, 120))}`
      const res = await fetch(url, { method: 'POST' })
      req.payload.logger.info(`[rebuild] build solicitado (${res.status}): ${reason}`)
    } catch (err) {
      req.payload.logger.error({ err, msg: '[rebuild] falha ao chamar build hook' })
    }
  }
  // Em ambiente serverless o processo pode morrer antes do debounce — dispara direto.
  if (process.env.NETLIFY || process.env.VERCEL) {
    void fire()
    return
  }
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void fire(), 20_000)
}
