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
