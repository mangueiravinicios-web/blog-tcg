/** Põe as imagens já gravadas no lugar dos marcadores IMGTOKEN do texto (sem dependências, testável). */

export type ResolvedImage = { mediaId: string | number; caption?: string }

/** Nó de imagem do editor (com legenda). */
export const uploadNode = (img: ResolvedImage) => ({
  type: 'upload',
  version: 3,
  format: '',
  id: Math.random().toString(16).slice(2, 14) + Date.now().toString(16),
  fields: img.caption ? { caption: img.caption } : {},
  relationTo: 'media',
  value: img.mediaId,
})

const TOKEN = /IMGTOKEN\d+X/g
const textOf = (node: any): string => (node?.children ?? []).map((c: any) => (typeof c.text === 'string' ? c.text : textOf(c))).join('')

/** Tira marcadores de qualquer texto (nunca aparece "IMGTOKEN" no post). */
const stripTokens = (node: any): any => {
  if (typeof node?.text === 'string') return { ...node, text: node.text.replace(TOKEN, '').replace(/\s{2,}/g, ' ') }
  if (Array.isArray(node?.children)) return { ...node, children: node.children.map(stripTokens).filter((c: any) => !(typeof c.text === 'string' && c.text === '')) }
  return node
}

/**
 * Troca cada parágrafo-marcador pela imagem. Marcador que grudou num parágrafo com texto:
 * a imagem entra logo depois desse parágrafo e o marcador some do texto.
 */
export const placeBodyImages = (content: any, images: Record<string, ResolvedImage>) => {
  const children: any[] = []
  for (const node of content?.root?.children ?? []) {
    const text = textOf(node)
    const found = text.match(TOKEN)
    if (!found) {
      children.push(node)
      continue
    }
    const rest = text.replace(TOKEN, '').trim()
    if (rest) children.push(stripTokens(node))
    for (const t of found) if (images[t]) children.push(uploadNode(images[t]))
  }
  return { ...content, root: { ...content.root, children } }
}
