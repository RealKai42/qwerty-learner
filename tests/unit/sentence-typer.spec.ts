import type { LineResult, TyperSettings } from '@/pages/Sentence/SentenceTyper'
import { SentenceTyper } from '@/pages/Sentence/SentenceTyper'
import { expect, test } from '@playwright/test'

const g = globalThis as unknown as { window?: unknown }
g.window ??= { setTimeout, clearTimeout }

function start(text: string, settings: Partial<TyperSettings> = {}) {
  const results: LineResult[] = []
  const typer = new SentenceTyper([{ text, blanks: [], hides: 'nothing' }], () => ({ onMistake: 'clear', isStrict: false, ...settings }), {
    onLineTyped: (_, result) => results.push(result),
  })
  const type = (keys: string) => Array.from(keys).forEach((key) => typer.type(key))
  return { typer, results, type }
}

for (const [text, keys] of [
  ['Er heißt Jörg.', 'er heisst joerg'],
  ['Er heißt Jörg.', 'er heißt jorg'],
  ['Menü, bitte.', 'menue bitte'],
  ['Wir säen „Weizen“.', 'wir saeen weizen'],
  ["Ma sœur a dit : « C'est l'été ! »", 'ma soeur a dit cest lete'],
  ['¿Dónde está el niño?', 'donde esta el nino'],
  ['Моя тётя — врач, а подъезд — здесь.', 'моя тетя врач а подъезд здесь'],
  ['Ещё один йогурт?', 'ещё один йогурт'],
  ['안녕하세요? 제 이름은 수미예요.', 'ㅇㅏㄴㄴㅕㅇㅎㅏㅅㅔㅇㅛ ㅈㅔ ㅇㅣㄹㅡㅁㅇㅡㄴ ㅅㅜㅁㅣㅇㅖㅇㅛ'],
  ['"TV를 봐요."', 'ㅅㅍㄹㅡㄹ ㅂㅗㅏㅇㅛ'],
]) {
  test(`${text} is typed with ${keys}`, () => {
    const { results, type } = start(text)
    type(keys)
    expect(results).toHaveLength(1)
    expect(results[0].wrongCount).toBe(0)
  })
}

test('a German text can be typed with its marks and capital letters', () => {
  const { results, type } = start('„Straße“, sagt Ülo.', { isStrict: true })
  type('"Strasse", sagt Uelo.')
  expect(results[0]?.wrongCount).toBe(0)
})

test('a syllable in part is no letter yet, and goes back letter by letter', () => {
  const { typer, type } = start('한국')
  type('ㅎㅏ')
  expect(typer.word).toMatchObject({ position: 0, open: { typed: ['ㅎ', 'ㅏ'] } })
  typer.deleteBackward(false)
  expect(typer.word.open.typed).toEqual(['ㅎ'])
  type('ㅏㄴ')
  expect(typer.word).toMatchObject({ position: 1, open: { typed: [] } })
})

test('the rest of a wrong syllable is no further mistake', () => {
  const { typer, results, type } = start('한국', { onMistake: 'continue' })
  type('ㅎㅓㄴㄱㅜㄱ')
  expect(typer.word.marks[0]).toEqual({ typed: 'ㅓ' })
  expect(typer.word.marks[1]).toBe('right')
  expect(results[0].wrongCount).toBe(1)
})

test('the keyboard hears of every key of a wrong syllable', () => {
  const { typer, type } = start('한국', { onMistake: 'continue' })
  const shown: (string | undefined)[] = []
  typer.subscribe(() => shown.push(typer.nextKey))
  type('ㅂㅏㄴㄱ')
  expect(shown).toEqual(['k', 's', 'r', 'n'])
})

test('after a wrong key, the letters that the fingers still type are no mistakes', () => {
  const { typer, type } = start('Straße')
  type('stras')
  type('xe')
  expect(typer.word).toMatchObject({ mistakeCount: 1, open: { typed: [] } })
})

test('the signs before a Spanish question are typed with the usual ones', () => {
  const { typer, results, type } = start('¿Qué tal? ¡Bien!', { isStrict: true })
  type('?Que tal? !Bien!')
  expect(typer.word.mistakeCount).toBe(0)
  expect(results).toHaveLength(1)
  const own = start('¿Qué tal? ¡Bien!', { isStrict: true })
  own.type('¿Qué tal? ¡Bien!')
  expect(own.results).toHaveLength(1)
})

/** Types with this time between two keys. */
function typeEvery(typer: SentenceTyper, keys: string, gap: number) {
  const { now } = performance
  let time = 1000
  performance.now = () => time
  for (const key of keys) {
    typer.type(key)
    time += gap
  }
  performance.now = now
}

for (const [text, keys, count] of [
  ['한국', 'ㅎㅏㄴㄱㅜㄱ', 6],
  ['Fuß', 'fuss', 4],
  ['sœur', 'soeur', 5],
  ['für', 'fur', 3],
  // As on a phone, the e that may be left out does not count.
  ['für', 'fuer', 3],
  ['niño', 'nino', 4],
  ['"한국"', 'ㅎㅏㄴㄱㅜㄱ', 6],
] as const) {
  test(`every key of ${text} counts, and so does its time: ${keys}`, () => {
    const { typer, results } = start(text)
    typeEvery(typer, keys, 200)
    expect(results[0]).toMatchObject({ correctCount: count, wrongCount: 0, time: (keys.length - 1) * 200 })
  })
}

test('the time of a syllable is that of all its keys, and the first one starts the word', () => {
  const { typer, results } = start('한국')
  expect(typer.hasBegunWord).toBe(false)
  typer.type('ㅎ')
  expect(typer.hasBegunWord).toBe(true)
  typer.deleteBackward(false)
  expect(typer.hasBegunWord).toBe(false)
  typeEvery(typer, 'ㅎㅏㄴㄱㅜㄱ', 200)
  expect(results[0].keys[0]).toMatchObject({ word: '한국', timing: [600] })
})

test('a syllable in part is behind the quotation mark, which can be left out', () => {
  const { typer, results, type } = start('"한국"', { onMistake: 'continue' })
  type('ㅎ')
  expect(typer.word).toMatchObject({ position: 1, marks: ['right'], open: { typed: ['ㅎ'] } })
  type('ㅓㄴㄱㅜㄱ')
  expect(typer.word.marks.slice(0, 3)).toEqual(['right', { typed: 'ㅓ' }, 'right'])
  expect(typer.word).toMatchObject({ mistakeCount: 1, wrongKeys: { 1: ['ㅓ'] } })
  expect(results[0]).toMatchObject({ correctCount: 5, wrongCount: 1 })
})

for (const [text, keys] of [
  ['"한국"', 'ㅂㅏㄴㄱㅜㄱ'],
  ['"hello"', 'xello'],
  ['„Straße“', 'xtrasse'],
  ['¡Hola!', 'xola'],
  // The other key of the letter is still to come, however it is typed.
  ['sœur', 'sxeur'],
  ['sœur', 'soxur'],
  ['Straße', 'straxse'],
  ['Straße', 'strasxe'],
  ['Fuß', 'fuxs'],
] as const) {
  test(`with mistakes that stay, ${keys} for ${text} is one mistake`, () => {
    const { typer, results, type } = start(text, { onMistake: 'continue' })
    type(keys)
    expect(typer.word.mistakeCount).toBe(1)
    expect(results[0]).toMatchObject({ correctCount: keys.length - 1, wrongCount: 1 })
  })
}

for (const [text, keys, wrongCount] of [
  ['A well-known one', 'a well0known one', 1],
  ['A well-known one', 'a wellpknown one', 1],
  ["I don't know", 'i donlt know', 1],
  ['It is 3.5 kg', 'it is 3l5 kg', 1],
  ['An der Nord-Süd', 'an der nordpsud', 1],
  ["Voilà l'été", 'voila lmete', 1],
  ['"Oh no', 'ih no', 1],
  ['저는 K-팝을', 'ㅈㅓㄴㅡㄴ ㅏㅂㅏㅂㅇㅡㄹ', 1],
] as const) {
  test(`with mistakes that stay, ${keys} for ${text} has ${wrongCount} wrong`, () => {
    const { results, type } = start(text, { onMistake: 'continue' })
    type(keys)
    expect(results.map((result) => result.wrongCount)).toEqual([wrongCount])
  })
}

test('the time of a letter is that since the key before it, also when that one was taken back', async () => {
  const { typer, results, type } = start('cat')
  const gaps = [
    ['c', 0],
    ['a', 100],
    ['BACK', 0],
    ['a', 700],
    ['t', 100],
  ] as const
  let time = 1000
  const { now } = performance
  performance.now = () => time
  try {
    for (const [key, gap] of gaps) {
      time += gap
      if (key === 'BACK') typer.deleteBackward(false)
      else type(key)
    }
  } finally {
    performance.now = now
  }
  expect(results[0].keys?.[0].timing).toEqual([700, 100])
})

test('a wrong letter that goes away is on show in its own place', () => {
  const { typer, type } = start('"한국"')
  type('ㅎㅓ')
  expect(typer.word.marks).toEqual(['right', { typed: 'ㅓ' }])
})

test('the sentence is typed with the last key of a wrong syllable, or with the space', () => {
  const { results, type } = start('한국', { onMistake: 'continue' })
  type('ㅎㅏㄴㅂㅜ')
  expect(results).toHaveLength(0)
  type('ㄱ')
  expect(results[0]).toMatchObject({ correctCount: 5, wrongCount: 1 })
  const early = start('한국', { onMistake: 'continue' })
  early.type('ㅎㅏㄴㅂ ')
  expect(early.results).toHaveLength(1)
  expect(early.typer.isDone).toBe(true)
})

test('a space in the middle of a syllable is a mistake, and one too many before it is not', () => {
  const { typer, type } = start('한국')
  type(' ')
  expect(typer.word.mistakeCount).toBe(0)
  type('ㅎ ')
  expect(typer.word.mistakeCount).toBe(1)
})

test('with mistakes that stay, the e of ue may follow a wrong ü, and a key of its own may be wrong too', () => {
  for (const [text, keys] of [
    ['für', 'fxer'],
    ['für', 'fxr'],
    ['Straße', 'straxe'],
    ['sœur', 'sxur'],
  ]) {
    const { typer, results, type } = start(text, { onMistake: 'continue' })
    type(keys)
    expect(typer.word.mistakeCount, keys).toBe(1)
    expect(results[0], keys).toMatchObject({ wrongCount: 1 })
  }
})

test('capital letters count in strict typing, also where two keys give one letter', () => {
  const count = (text: string, keys: string) => {
    const { typer, type } = start(text, { isStrict: true })
    type(keys)
    return typer.word.mistakeCount
  }
  expect(count('Fuß', 'FuSS')).toBe(1)
  expect(count('Fuß', 'FusS')).toBe(1)
  expect(count('für', 'fuEr')).toBe(1)
  expect(count('Œuvre', 'oeuvre')).toBe(1)
  for (const keys of ['Fuss', 'Fuß']) expect(count('Fuß', keys)).toBe(0)
  for (const keys of ['Oeuvre', 'OEuvre']) expect(count('Œuvre', keys)).toBe(0)
  for (const keys of ['Uebung', 'UEbung', 'Ubung']) expect(count('Übung', keys)).toBe(0)
})
