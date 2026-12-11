/** Utilitários mínimos para montar documentos Lexical (estruturas de template e seed). */
type Node = Record<string, unknown>

export const text = (t: string, format = 0): Node => ({
  type: 'text', text: t, format, detail: 0, mode: 'normal', style: '', version: 1,
})
export const p = (...children: (string | Node)[]): Node => ({
  type: 'paragraph', direction: 'ltr', format: '', indent: 0, version: 1, textFormat: 0, textStyle: '',
  children: children.map((c) => (typeof c === 'string' ? text(c) : c)),
})
export const h = (tag: 'h2' | 'h3' | 'h4', t: string): Node => ({
  type: 'heading', tag, direction: 'ltr', format: '', indent: 0, version: 1, children: [text(t)],
})
export const li = (t: string | Node[], value: number): Node => ({
  type: 'listitem', value, direction: 'ltr', format: '', indent: 0, version: 1,
  children: typeof t === 'string' ? [text(t)] : t,
})
export const ul = (items: (string | Node[])[], ordered = false): Node => ({
  type: 'list', listType: ordered ? 'number' : 'bullet', tag: ordered ? 'ol' : 'ul', start: 1,
  direction: 'ltr', format: '', indent: 0, version: 1,
  children: items.map((t, i) => li(t, i + 1)),
})
export const link = (t: string, url: string, newTab = true): Node => ({
  type: 'link', direction: 'ltr', format: '', indent: 0, version: 3,
  fields: { linkType: 'custom', url, newTab },
  children: [text(t)],
})
export const block = (blockType: string, fields: Record<string, unknown>): Node => ({
  type: 'block', version: 2, format: '',
  fields: { id: Math.random().toString(36).slice(2, 12) + Date.now().toString(36), blockName: '', blockType, ...fields },
})
export const root = (...children: Node[]) => ({
  root: { type: 'root', direction: 'ltr', format: '', indent: 0, version: 1, children },
})

/** Verdadeiro se o documento Lexical não tem texto nem blocos. */
export const isEmptyRichText = (value: any): boolean => {
  const children = value?.root?.children
  if (!Array.isArray(children) || children.length === 0) return true
  const hasContent = (n: any): boolean =>
    n?.type === 'block' || n?.type === 'upload' || (typeof n?.text === 'string' && n.text.trim() !== '') ||
    (Array.isArray(n?.children) && n.children.some(hasContent))
  return !children.some(hasContent)
}

/** Texto puro de um documento Lexical (para contagem de palavras etc.). */
export const plainText = (value: any): string => {
  const out: string[] = []
  const walk = (n: any) => {
    if (typeof n?.text === 'string') out.push(n.text)
    if (Array.isArray(n?.children)) n.children.forEach(walk)
    if (['paragraph', 'heading', 'listitem', 'quote'].includes(n?.type)) out.push('\n')
  }
  walk(value?.root)
  return out.join('').replace(/\n{2,}/g, '\n').trim()
}
