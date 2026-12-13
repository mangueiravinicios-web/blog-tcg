/**
 * Troca cada linha "[[carta: …]]" por um marcador CARTATOKEN{n}X num parágrafo próprio.
 * Só espaço e tab nas pontas: \s pegaria as quebras de linha em volta e grudaria
 * o marcador no parágrafo vizinho (aí a imagem não entra e o marcador aparece no texto).
 */
export function tokenizeCards(markdown: string): { md: string; tokens: Record<string, string> } {
  const tokens: Record<string, string> = {}
  let n = 0
  const md = markdown.replace(/^[ \t]*\[\[[ \t]*carta[ \t]*:[ \t]*([^\]\n]+?)[ \t]*\]\][ \t]*$/gim, (_m, name: string) => {
    const t = `CARTATOKEN${++n}X`
    tokens[t] = name
    return t
  })
  return { md, tokens }
}
