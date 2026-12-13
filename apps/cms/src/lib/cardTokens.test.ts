import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tokenizeCards } from './cardTokens.ts'

test('linhas de carta entre parágrafos mantêm as linhas em branco', () => {
  const { md, tokens } = tokenizeCards('ex.\n\n[[carta: MEG 1]]\n\n[[carta: MEG 2]]\n\nAs Energias')
  assert.equal(md, 'ex.\n\nCARTATOKEN1X\n\nCARTATOKEN2X\n\nAs Energias')
  assert.deepEqual(tokens, { CARTATOKEN1X: 'MEG 1', CARTATOKEN2X: 'MEG 2' })
})

test('carta logo depois de uma lista não gruda no último item', () => {
  const { md } = tokenizeCards('- item a\n- item b\n\n[[carta: Ditto]]\n\nTexto')
  assert.equal(md, '- item a\n- item b\n\nCARTATOKEN1X\n\nTexto')
})

test('espaços e tabs nas pontas e no nome', () => {
  const { md, tokens } = tokenizeCards('a\n\n \t[[ carta :  Mega Lucario ex ]]\t\n\nb')
  assert.equal(md, 'a\n\nCARTATOKEN1X\n\nb')
  assert.equal(tokens.CARTATOKEN1X, 'Mega Lucario ex')
})

test('carta no meio de um parágrafo não é trocada', () => {
  const { md } = tokenizeCards('veja [[carta: MEG 1]] aqui')
  assert.equal(md, 'veja [[carta: MEG 1]] aqui')
})
