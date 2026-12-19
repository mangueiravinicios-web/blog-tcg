import { test } from 'node:test'
import assert from 'node:assert/strict'
import { placeBodyImages } from './placeImages.ts'

const para = (text: string) => ({ type: 'paragraph', children: [{ type: 'text', text }] })
const doc = (...children: any[]) => ({ root: { type: 'root', children } })

test('cada marcador vira a imagem com legenda, na ordem', () => {
  const out = placeBodyImages(doc(para('Intro'), para('IMGTOKEN0X'), para('IMGTOKEN1X'), para('Fim')), {
    IMGTOKEN0X: { mediaId: 10, caption: 'Pikachu ex' },
    IMGTOKEN1X: { mediaId: 11 },
  })
  const kids = out.root.children
  assert.equal(kids.length, 4)
  assert.equal(kids[1].type, 'upload')
  assert.equal(kids[1].value, 10)
  assert.deepEqual(kids[1].fields, { caption: 'Pikachu ex' })
  assert.equal(kids[2].value, 11)
  assert.equal(kids[3].children[0].text, 'Fim')
})

test('imagem que não baixou some sem deixar marcador', () => {
  const out = placeBodyImages(doc(para('IMGTOKEN0X'), para('Texto')), {})
  assert.equal(out.root.children.length, 1)
  assert.ok(!JSON.stringify(out).includes('IMGTOKEN'))
})

test('marcador grudado num parágrafo: texto fica, imagem entra logo depois', () => {
  const out = placeBodyImages(doc(para('Veja a carta IMGTOKEN0X abaixo')), { IMGTOKEN0X: { mediaId: 5 } })
  const kids = out.root.children
  assert.equal(kids.length, 2)
  assert.equal(kids[0].children[0].text, 'Veja a carta abaixo')
  assert.equal(kids[1].value, 5)
})
