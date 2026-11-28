// Validatie van het reserveringsformulier (create-booking): een gast mag niet
// meer vastlopen op een kenteken of een vrije tekst. Zie validatie.ts.
import test from 'node:test'
import assert from 'node:assert/strict'
import { kentekensUit, emailGeldig, zacht, notaMetRest } from '../supabase/functions/create-booking/validatie.ts'

test('kentekens: komma-gescheiden blijft zoals vroeger werken', () => {
  assert.deepEqual(kentekensUit('1-ABC-123, 2-XYZ-789'), { platen: ['1-ABC-123', '2-XYZ-789'], rest: null })
})

test('kentekens: "en", spatie, slash, puntkomma en nieuwe regel scheiden ook', () => {
  for (const inv of ['1-ABC-123 en 2-DEF-456', '1-ABC-123 2-DEF-456', '1-ABC-123/2-DEF-456', '1-ABC-123;2-DEF-456', '1-ABC-123\n2-DEF-456', '1-ABC-123 & 2-DEF-456']) {
    assert.deepEqual(kentekensUit(inv), { platen: ['1-ABC-123', '2-DEF-456'], rest: null }, inv)
  }
})

test('kentekens: Nederlandse en Duitse platen met spaties blijven heel', () => {
  assert.deepEqual(kentekensUit('XG 123 K').platen, ['XG 123 K'])
  assert.deepEqual(kentekensUit('K AB 1234').platen, ['K AB 1234'])
  assert.deepEqual(kentekensUit('XG-123-K en K AB 1234').platen, ['XG-123-K', 'K AB 1234'])
})

test('kentekens: vrije tekst weigert niets maar gaat naar de notitie', () => {
  const r = kentekensUit('weet ik nog niet')
  assert.deepEqual(r.platen, [])
  assert.equal(r.rest, 'weet ik nog niet')
})

test('kentekens: gemengd — het echte kenteken blijft, de originele tekst gaat mee naar de notitie', () => {
  const r = kentekensUit('1-ABC-123 en aanhangwagen volgt')
  assert.deepEqual(r.platen, ['1-ABC-123'])
  assert.match(r.rest ?? '', /aanhangwagen/)
})

test('kentekens: leeg, dubbels en hoofdletters', () => {
  assert.deepEqual(kentekensUit(''), { platen: [], rest: null })
  assert.deepEqual(kentekensUit(null), { platen: [], rest: null })
  assert.deepEqual(kentekensUit('1-abc-123, 1-ABC-123').platen, ['1-ABC-123'])
})

test('kentekens: meer dan 20 → eerste 20, rest in de notitie', () => {
  const veel = Array.from({ length: 25 }, (_, i) => `1-AB${String.fromCharCode(65 + (i % 26))}-${100 + i}`).join(', ')
  const r = kentekensUit(veel)
  assert.equal(r.platen.length, 20)
  assert.ok(r.rest)
})

test('kentekens: nooit langer dan 15 tekens per kenteken', () => {
  const r = kentekensUit('1-ABC-123 2-DEF-456 3-GHI-789 4-JKL-012')
  assert.ok(r.platen.every((p) => p.length <= 15))
  assert.equal(r.platen.length, 4)
})

test('e-mail: tikfouten worden afgekeurd, gewone adressen niet', () => {
  for (const ok of ['jan@gmail.com', 'jan.janssens+camping@telenet.be', 'a@b.co']) assert.equal(emailGeldig(ok), true, ok)
  for (const slecht of ['jan@gmail', 'jan@gmail,com', 'jan gmail.com', 'jan@@gmail.com', '', 'jan@gmail.com,tom@x.be']) assert.equal(emailGeldig(slecht), false, slecht)
})

test('zacht: leeg → null, te lang → afgekapt', () => {
  assert.equal(zacht('   ', 10), null)
  assert.equal(zacht(undefined, 10), null)
  assert.equal(zacht('abcdefghijkl', 5), 'abcde')
})

test('notaMetRest: combineert notitie en restant binnen de limiet', () => {
  assert.equal(notaMetRest('late aankomst', null), 'late aankomst')
  assert.equal(notaMetRest(null, 'weet ik nog niet'), 'Kenteken(s) zoals ingevuld: weet ik nog niet')
  assert.equal(notaMetRest('x', 'y'), 'x\n\nKenteken(s) zoals ingevuld: y')
  assert.ok((notaMetRest('x'.repeat(5000), 'y') ?? '').length <= 2000)
  assert.equal(notaMetRest(null, null), null)
})
