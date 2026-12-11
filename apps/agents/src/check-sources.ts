/** Testa cada fonte e mostra quantos itens o feed trouxe. */
import { readSource } from './fetch'
import { SOURCES } from './sources'

for (const s of SOURCES) {
  try {
    const { items, feedUrl } = await readSource(s)
    console.log(`✓ ${s.name.padEnd(28)} ${String(items.length).padStart(3)} itens  ${feedUrl}`)
    if (items[0]) console.log(`    ex.: ${items[0].title}`)
  } catch (e) {
    console.log(`✗ ${s.name.padEnd(28)} ${(e as Error).message}`)
  }
}
