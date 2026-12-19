import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cachePrefix, captionFromAlt, parsePocketRef, pocketText, tokenizeImages } from './imageTokens.ts'

test('muitas imagens num envio só, cada uma no seu parágrafo', () => {
  const md = [
    'Intro.',
    '[[carta: MEG 77]]',
    '[[carta-pocket: B1 102 | Mega Altaria ex]]',
    '[[carta-pocket: B2 116 | Lugia ex | https://www.serebii.net/tcgpocket/x/116.jpg]]',
    '[[imagem: https://site.com/a.jpg | Caixa de treinador | Divulgação/Copag | https://copag.com.br]]',
    '![Booster](https://site.com/b.png "Divulgação")',
    'Fim.',
  ].join('\n')
  const { md: out, tokens, invalid } = tokenizeImages(md)
  assert.equal(out, 'Intro.\n\nIMGTOKEN1X\n\nIMGTOKEN2X\n\nIMGTOKEN3X\n\nIMGTOKEN4X\n\nIMGTOKEN5X\n\nFim.')
  assert.deepEqual(invalid, [])
  assert.deepEqual(tokens.IMGTOKEN1X, { kind: 'carta', ref: 'MEG 77', name: undefined, url: undefined })
  assert.deepEqual(tokens.IMGTOKEN2X, { kind: 'pocket', set: 'B1', num: '102', name: 'Mega Altaria ex', url: undefined })
  assert.deepEqual(tokens.IMGTOKEN3X, { kind: 'pocket', set: 'B2', num: '116', name: 'Lugia ex', url: 'https://www.serebii.net/tcgpocket/x/116.jpg' })
  assert.deepEqual(tokens.IMGTOKEN4X, { kind: 'url', url: 'https://site.com/a.jpg', caption: 'Caixa de treinador', credit: 'Divulgação/Copag', creditUrl: 'https://copag.com.br' })
  assert.deepEqual(tokens.IMGTOKEN5X, { kind: 'url', url: 'https://site.com/b.png', caption: 'Booster', credit: 'Divulgação' })
})

test('imagem logo depois de uma lista não gruda no item', () => {
  const { md } = tokenizeImages('- a\n- b\n[[carta-pocket: A1 1]]\nTexto')
  assert.equal(md, '- a\n- b\n\nIMGTOKEN1X\n\nTexto')
})

test('código do Pocket mantém minúsculas e aceita promo', () => {
  assert.deepEqual(parsePocketRef('A4a 23'), { set: 'A4a', num: '23' })
  assert.deepEqual(parsePocketRef('B1a #007'), { set: 'B1a', num: '7' })
  assert.deepEqual(parsePocketRef('P-A 12'), { set: 'P-A', num: '12' })
  assert.equal(parsePocketRef('Mega Altaria ex'), null)
})

test('linha inválida vira aviso e sai do texto', () => {
  const { md, invalid, tokens } = tokenizeImages('a\n[[carta-pocket: Lugia ex]]\nb')
  assert.equal(md, 'a\nb')
  assert.deepEqual(invalid, ['[[carta-pocket: Lugia ex]]'])
  assert.deepEqual(tokens, {})
})

test('imagem no meio do parágrafo e dentro de bloco de código não é trocada', () => {
  const src = 'veja [[carta: MEG 1]] aqui\n```\n[[carta: MEG 2]]\n```'
  const { md, tokens } = tokenizeImages(src)
  assert.equal(md, src)
  assert.deepEqual(tokens, {})
})

test('mesma imagem, mesmo arquivo na biblioteca (reaproveita)', () => {
  const a = tokenizeImages('[[carta-pocket: B1 102]]').tokens.IMGTOKEN1X
  const b = tokenizeImages('[[carta-pocket: B1 #0102 | Mega Altaria ex]]').tokens.IMGTOKEN1X
  assert.equal(cachePrefix(a), cachePrefix(b))
  assert.notEqual(cachePrefix(a), cachePrefix(tokenizeImages('[[carta-pocket: B1 103]]').tokens.IMGTOKEN1X))
})

test('legenda reconstruída do alt gravado', () => {
  const t = pocketText('Lugia ex', 'B2', '116')
  assert.equal(captionFromAlt(t.alt), t.caption)
  assert.equal(captionFromAlt('Carta Mega Lucario ex, da coleção Megaevolução, nº 77'), 'Mega Lucario ex · Megaevolução, nº 77')
})

test('quebra de linha do Windows e linha de carta colada no parágrafo viram imagens', () => {
  const md = 'Texto sobre a coleção.\r\n[[carta: MEG 77]]\r\n[[carta: Mega Lucario ex]]\r\n[[carta-pocket: B1 102 | Mega Altaria ex]]\r\nDepois.'
  const { md: out, tokens, invalid } = tokenizeImages(md)
  assert.equal(Object.keys(tokens).length, 3)
  assert.deepEqual(invalid, [])
  assert.ok(!out.includes('\r'))
  assert.ok(!out.includes('[[carta'))
  // cada marcador em parágrafo próprio, separado do texto
  assert.equal(out, 'Texto sobre a coleção.\n\nIMGTOKEN1X\n\nIMGTOKEN2X\n\nIMGTOKEN3X\n\nDepois.')
})
