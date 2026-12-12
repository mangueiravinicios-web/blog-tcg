/** Mesma notícia vinda de sites diferentes: compara as palavras dos títulos. */

const STOP = new Set(
  'a o as os de da do das dos e em no na nos nas um uma para por com que se the of and to in on for with is are new novo nova pokemon pokémon tcg card cards carta cartas estampas ilustradas game'.split(' '),
)

export const titleWords = (t: string) =>
  new Set(
    t
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9 ]+/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  )

/** Verdadeiro quando os dois títulos falam da mesma coisa (≥ 3 palavras em comum e ≥ 50% de sobreposição). */
export const sameStory = (a: Set<string>, b: Set<string>) => {
  let common = 0
  for (const w of a) if (b.has(w)) common++
  const smaller = Math.min(a.size, b.size)
  return common >= 3 && smaller > 0 && common / smaller >= 0.5
}
