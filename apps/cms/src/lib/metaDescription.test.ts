import { test } from 'node:test'
import assert from 'node:assert/strict'
import { metaDescription } from './metaDescription.ts'

test('curto fica igual', () => assert.equal(metaDescription('Frase curta.'), 'Frase curta.'))
test('corta na última frase que cabe', () => {
  const d = metaDescription('A caixa sai em 12 de fevereiro de 2027 nos EUA, com 8 boosters, o Mega Rayquaza ex de arte cheia e acessórios da Dragon Shield. Ainda não há anúncio para o Brasil.')
  assert.ok(d.length <= 155 && d.endsWith('.'), d)
})
test('nunca corta no meio da palavra', () => {
  const d = metaDescription('palavra '.repeat(40))
  assert.ok(d.length <= 155 && d.endsWith('…') && !/palavr…$/.test(d), d)
})
