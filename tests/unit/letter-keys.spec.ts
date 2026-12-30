import { WordTyping } from '@/pages/Typing/phone/WordTyping'
import { NO_OPEN_KEYS, readLetterKey, toPlainKeys } from '@/utils/letterKeys'
import { toSpoken, withoutArticle } from '@/utils/spokenWord'
import { expect, test } from '@playwright/test'

/** The letters that the keys give, `null` at a mistake, and the letters that were typed without their accent. */
function type(word: string, keys: string, isIgnoreCase = true) {
  let open = NO_OPEN_KEYS
  let typed = ''
  let plain: string[] = []
  for (const key of keys) {
    const reading = readLetterKey(word[typed.length], key, open, isIgnoreCase)
    open = reading.open
    if (reading.kind === 'other') return null
    if (reading.kind === 'spare') plain = plain.slice(0, -1)
    if (reading.kind === 'letter') {
      typed += reading.letter
      if (reading.isPlain) plain.push(reading.letter)
    }
  }
  return { typed, plain: plain.join('') }
}

test('German letters can be typed as they are, without their accent, or with two letters', () => {
  expect(type('grün', 'grün')).toEqual({ typed: 'grün', plain: '' })
  expect(type('grün', 'grun')).toEqual({ typed: 'grün', plain: 'ü' })
  expect(type('grün', 'gruen')).toEqual({ typed: 'grün', plain: '' })
  expect(type('Äpfel', 'aepfel')).toEqual({ typed: 'Äpfel', plain: '' })
  expect(type('grün', 'gron')).toBeNull()
  expect(type('grün', 'grueen')).toBeNull()
  expect(type('schon', 'schoen')).toBeNull()
})

test('the letter after an umlaut can be an e itself', () => {
  expect(type('säen', 'säen')?.typed).toBe('säen')
  expect(type('säen', 'saen')?.typed).toBe('säen')
  expect(type('säen', 'saeen')?.typed).toBe('säen')
})

test('ß takes both letters', () => {
  expect(type('Straße', 'strasse')).toEqual({ typed: 'Straße', plain: '' })
  expect(type('Straße', 'straße')).toEqual({ typed: 'Straße', plain: '' })
  expect(type('Straße', 'strase')).toBeNull()
  expect(type('Fuß', 'fus')?.typed).toBe('Fu')
  expect(type('Fuß', 'fuss')?.typed).toBe('Fuß')
  expect(type('dass', 'dass')?.typed).toBe('dass')
})

test('capital letters count when they should', () => {
  expect(type('Übung', 'ubung', false)).toBeNull()
  expect(type('Übung', 'Uebung', false)?.typed).toBe('Übung')
})

function typeOnPhone(word: string, keys: string) {
  const typing = new WordTyping(word, true)
  Array.from(keys).forEach((key, i) => typing.type(key, 1000 + i * 200))
  return { isDone: typing.isDone, wrongCount: typing.wrongCount }
}

for (const [word, plain] of [
  ['été', 'ete'],
  ['garçon', 'garcon'],
  ["l'œil", "l'oeil"],
  ['la sœur', 'la soeur'],
  ['forêt', 'foret'],
  ['maïs', 'mais'],
  ['week-end', 'week-end'],
  ["s'asseoir", "s'asseoir"],
  ['el niño', 'el nino'],
  ['el pingüino', 'el pinguino'],
  ['la canción', 'la cancion'],
]) {
  test(`${word} can be typed with plain letters and with its own`, () => {
    expect(type(word, plain)?.typed).toBe(word)
    expect(type(word, word)).toEqual({ typed: word, plain: '' })
    // The signs and spaces come by themselves there.
    expect(typeOnPhone(word, plain.replace(/[^a-z]/g, ''))).toEqual({ isDone: true, wrongCount: 0 })
  })
}

test('letters without their accent are known', () => {
  expect(type('été', 'été')?.plain).toBe('')
  expect(type('été', 'éte')?.plain).toBe('é')
  // As people write it when they know the letter.
  expect(type('œil', 'oeil')?.plain).toBe('')
})

test('another letter is still a mistake', () => {
  expect(type('été', 'eta')).toBeNull()
  expect(type('œil', 'oi')).toBeNull()
  expect(type('œil', 'e')).toBeNull()
  expect(typeOnPhone('œil', 'œil')).toEqual({ isDone: true, wrongCount: 0 })
  expect(toPlainKeys('Œ')).toEqual(['o', 'e'])
})

test('the article is left out only when the word is asked for without it', () => {
  expect(toSpoken("l'œil", 'fr')).toBe("l'œil")
  expect(withoutArticle("l'œil", 'fr')).toBe('œil')
  expect(withoutArticle('les vacances', 'fr')).toBe('vacances')
  expect(withoutArticle('leçon', 'fr')).toBe('leçon')
  expect(withoutArticle('la canción', 'es')).toBe('canción')
  expect(withoutArticle('elegir', 'es')).toBe('elegir')
  expect(withoutArticle('la main', 'us')).toBe('la main')
})
