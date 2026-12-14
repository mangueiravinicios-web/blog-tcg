/**
 * Meta description de até `max` caracteres que termina em frase completa.
 * Corta na última frase que cabe; se não houver, na última vírgula/ponto e vírgula (fecha com ponto);
 * em último caso, na última palavra inteira com reticências. Nunca corta no meio da palavra.
 */
export function metaDescription(text: string, max = 155): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const head = t.slice(0, max + 1)
  let best = -1
  for (const m of head.matchAll(/[.!?](?=\s|$)/g)) if (m.index! + 1 <= max) best = m.index! + 1
  if (best >= 70) return t.slice(0, best)
  let clause = -1
  for (const m of head.matchAll(/[;,:—–](?=\s)/g)) if (m.index! < max) clause = m.index!
  if (clause >= 90) return t.slice(0, clause).replace(/\s+$/, '') + '.'
  const cut = head.lastIndexOf(' ', max - 1)
  return t.slice(0, cut > 0 ? cut : max - 1).replace(/[\s,;:—–-]+$/, '') + '…'
}
