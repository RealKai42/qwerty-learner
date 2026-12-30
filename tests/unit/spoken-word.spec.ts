import { toGermanSoundFile, toSpoken } from '@/utils/spokenWord'
import { expect, test } from '@playwright/test'
import { existsSync, readdirSync } from 'node:fs'

test('a German word is read without the labels and short forms of the dictionary', () => {
  expect(toSpoken('der/die Bekannte', 'de')).toBe('der Bekannte')
  expect(toSpoken('mit etw. vertraut sein', 'de')).toBe('mit etwas vertraut sein')
  expect(toSpoken('gut (adv.)', 'de')).toBe('gut')
  expect(toSpoken('Aufzug(Br.)', 'de')).toBe('Aufzug')
  expect(toSpoken('danke !', 'de')).toBe('danke!')
})

test('the name of a German sound tells capitals and umlauts apart in any file system', () => {
  expect(toGermanSoundFile('der Tisch')).toBe('der_w_2cisch.mp3')
  expect(toGermanSoundFile('weg')).not.toBe(toGermanSoundFile('Weg').toLowerCase())
  expect(existsSync(`public/sounds/de/${toGermanSoundFile('der Buchladen')}`)).toBe(true)
  const files = readdirSync('public/sounds/de').filter((name) => name.endsWith('.mp3'))
  expect(files.filter((name) => !/^[a-z0-9_]+\.mp3$/.test(name))).toEqual([])
})
