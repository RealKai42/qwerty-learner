import { toSoundFile, toSpoken, toTwin } from '@/utils/spokenWord'
import { getSpokenWords } from '@/utils/spokenWords'
import { expect, test } from '@playwright/test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

test('a German word is read without the labels and short forms of the dictionary', () => {
  expect(toSpoken('der/die Bekannte', 'de')).toBe('der Bekannte')
  expect(toSpoken('mit etw. vertraut sein', 'de')).toBe('mit etwas vertraut sein')
  expect(toSpoken('gut (adv.)', 'de')).toBe('gut')
  expect(toSpoken('Aufzug(Br.)', 'de')).toBe('Aufzug')
  expect(toSpoken('danke !', 'de')).toBe('danke!')
})

test('the name of a German sound tells capitals and umlauts apart in any file system', () => {
  expect(toSoundFile('der Tisch')).toBe('der_w_2cisch.mp3')
  expect(toSoundFile('weg')).not.toBe(toSoundFile('Weg').toLowerCase())
  expect(existsSync(`public/sounds/de/${toSoundFile('der Buchladen')}`)).toBe(true)
  const files = readdirSync('public/sounds/de').filter((name) => name.endsWith('.mp3'))
  expect(files.filter((name) => !/^[a-z0-9_]+\.mp3$/.test(name))).toEqual([])
})

test('the sound of a French or Spanish word has its article', () => {
  expect(toSpoken("l'œil", 'fr')).toBe("l'œil")
  expect(toSoundFile(toSpoken('el niño', 'es'))).toBe('el_wni_6po.mp3')
})

test('the sounds of Italian, Portuguese and Indonesian words are on this site', () => {
  expect(existsSync(`public/sounds/it/${toSoundFile("l'amico")}`)).toBe(true)
  expect(existsSync(`public/sounds/pt/${toSoundFile('o comboio')}`)).toBe(true)
  expect(existsSync(`public/sounds/id/${toSoundFile('selamat siang')}`)).toBe(true)
})

test('every word of the dictionaries of Brazil has a sound with the accent of Brazil', () => {
  for (const name of ['Brazil', 'Trade_Brazil', 'Power_Cars_Brazil']) {
    const words: { name: string }[] = JSON.parse(readFileSync(`public/dicts/Portuguese_${name}.json`, 'utf8'))
    const missing = words.filter(({ name }) => !existsSync(`public/sounds/pt-br/${toSoundFile(toSpoken(name, 'pt-br'))}`))
    expect(missing.map(({ name }) => name)).toEqual([])
  }
})

test('an Italian word is read without the short one before it', () => {
  expect(getSpokenWords("Dov'è", 'it')).toEqual(['è'])
  expect(getSpokenWords("dell'acqua.", 'it')).toEqual(['acqua'])
  expect(getSpokenWords("po'", 'it')).toEqual(['po'])
})

test('a Russian word that can be read in two ways has its own sound', () => {
  expect(toTwin('ru', 'замо́к')).toBe('замо́к')
  expect(toTwin('ru', 'соба́ка')).toBeUndefined()
  expect(toTwin('ru')).toBeUndefined()
  expect(toTwin('de', 'замо́к')).toBeUndefined()
  const dicts = readdirSync('public/dicts').filter((name) => name.startsWith('Russian_'))
  const words = dicts.flatMap((name) => JSON.parse(readFileSync(`public/dicts/${name}`, 'utf8')) as { name: string; notation?: string }[])
  const twins = Array.from(new Set(words.flatMap(({ notation }) => toTwin('ru', notation) ?? [])))
  expect(twins.length).toBeGreaterThan(60)
  expect(twins.filter((twin) => !existsSync(`public/sounds/ru/${toSoundFile(twin)}`))).toEqual([])
  // Two words with the same letters and another stress are both twins: otherwise one is read as the other.
  const stresses = new Map<string, Set<string>>()
  words.forEach(({ name, notation }) => stresses.set(name, (stresses.get(name) ?? new Set()).add(notation ?? name)))
  const pairs = Array.from(stresses.values()).filter((notations) => notations.size > 1)
  expect(pairs.flatMap((notations) => Array.from(notations)).filter((notation) => !toTwin('ru', notation))).toEqual([])
})
