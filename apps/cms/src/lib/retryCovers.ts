import type { Payload } from 'payload'
import { autoHeroImage, pagesFromPost, rankPages } from './officialImage'

/**
 * Posts na fila (revisão, aprovado ou agendado) que continuam sem imagem de destaque:
 * tenta de novo a busca da foto oficial nas páginas citadas.
 * Cobre falhas passageiras (site fora do ar, erro ao gravar o arquivo) sem o revisor precisar fazer nada.
 * Post sem nenhuma página útil é pulado: ele vai usar a capa automática do site.
 */
export const retryMissingCovers = async (payload: Payload, limit = 5) => {
  const missing = await payload.find({
    collection: 'posts',
    draft: true,
    depth: 0,
    limit: 50,
    pagination: false,
    overrideAccess: true,
    where: {
      and: [
        { editorialStatus: { in: ['revisao', 'aprovado', 'agendado'] } },
        { heroImage: { exists: false } },
      ],
    },
  })
  const fixed: string[] = []
  const tried: string[] = []
  for (const post of missing.docs as any[]) {
    if (tried.length >= limit) break
    const pages = pagesFromPost(post)
    if (!rankPages(pages).length) continue
    tried.push(post.title)
    try {
      const id = await autoHeroImage(payload, undefined, { title: post.title, pages })
      if (!id) continue
      await payload.update({
        collection: 'posts',
        id: post.id,
        draft: true,
        depth: 0,
        overrideAccess: true,
        context: { skipTelegram: true },
        data: { heroImage: id } as any,
      })
      fixed.push(post.title)
    } catch (err) {
      payload.logger.warn({ err, msg: `[imagem] nova tentativa falhou: ${post.title}` })
    }
  }
  if (fixed.length) payload.logger.info(`[imagem] capas recuperadas: ${fixed.join(' | ')}`)
  return { tried: tried.length, fixed }
}
