import { NO_OPEN_KEYS, readAccentKey } from '@/utils/accentKeys'
import { expect, test } from '@playwright/test'

/** The letters that the keys give, `null` at a mistake, and the letters that were typed without their accent. */
function type(word: string, keys: string, isIgnoreCase = true) {
  let open = NO_OPEN_KEYS
  let typed = ''
  let plain: string[] = []
  for (const key of keys) {
    const reading = readAccentKey(word[typed.length], key, open, isIgnoreCase)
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
