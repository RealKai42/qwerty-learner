import { WordTyping } from '@/pages/Typing/phone/WordTyping'
import { createLayout, isNeighbour, keyAt } from '@/pages/Typing/phone/keyLayout'
import { getAnswerEndings, getAnswerSpellings, matchAnswer, matchAnswerKeys } from '@/utils/examAnswers'
import { toSoundFile } from '@/utils/spokenWord'
import { expect, test } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'

type Answer = { name: string; notation: string; trans: string[] }
const words: Answer[] = JSON.parse(readFileSync('public/dicts/IELTS_listening_answers.json', 'utf-8'))
const word = (name: string, notation = 'read') => ({ name, notation })
const accepts = (name: string, notation?: string) => (text: string) => getAnswerSpellings(word(name, notation)).includes(text)

test('a time can have a colon or a point, and am with or without points and a space', () => {
  const isRight = accepts('9:30 am')
  expect(['9:30 am', '9.30 am', '9:30am', '9.30a.m.', '09:30 am'].filter((text) => !isRight(text))).toEqual([])
  // The half of the day was said.
  expect(isRight('9:30')).toBe(false)
  expect(isRight('9:30 pm')).toBe(false)
  expect(accepts('9:00 am')('09 am')).toBe(true)
  expect(accepts('2:00 pm')('2pm')).toBe(true)
  expect(accepts('8:00')("8 o'clock")).toBe(true)
  expect(accepts('8:00')('8')).toBe(false)
  expect(accepts('9:30', 'half past nine')('half past nine')).toBe(true)
})

test('a date can begin with the day or the month, in words or numbers', () => {
  const isRight = accepts('24 April')
  expect(
    ['24th April', '24th of April', 'April 24', 'April 24th', '24/4', '24/04', '04/24', '24 Apr', 'Apr. 24', 'April the 24th'].filter(
      (text) => !isRight(text),
    ),
  ).toEqual([])
  expect(['24nd April', '4 April', '24.04', '25/04'].filter(isRight)).toEqual([])
  const ordinals = ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '30th', '31st']
  expect(ordinals.filter((text) => !accepts(`${parseInt(text)} May`)(`${text} May`))).toEqual([])
  const isBirthday = accepts('12 October 1998')
  expect(['12th October 1998', 'October 12, 1998', '12/10/1998', '12/10/98'].filter((text) => !isBirthday(text))).toEqual([])
  expect(isBirthday('12 October')).toBe(false)
})

test('money, addresses and codes', () => {
  expect(['£1250', '£1,250 pounds', '£1,250.00'].filter((text) => !accepts('£1,250')(text))).toEqual([])
  // Cents have two digits.
  expect(accepts('£4.50')('£4.5')).toBe(false)
  expect(accepts('£45')('$45')).toBe(false)
  expect(['14 Haldon Rd', '14 Haldon Rd.'].filter((text) => !accepts('14 Haldon Road')(text))).toEqual([])
  expect(accepts('Flat 3, 48 Kings Road')('Flat 3 48 Kings Rd')).toBe(true)
  expect(accepts('SO16 4TL')('SO164TL')).toBe(true)
  expect(accepts('0113 496 0227')('01134960227')).toBe(true)
  expect(getAnswerSpellings(word('Marlowe'))).toEqual(['Marlowe'])
  expect(getAnswerSpellings(word('1886'))).toEqual(['1886'])
})

test('the spelling follows the input, and stays while it can', () => {
  const date = word('24 April')
  expect(matchAnswer(date, '24')).toBe('24 April')
  expect(matchAnswer(date, 'apr')).toBe('April 24')
  expect(matchAnswer(date, '24/')).toBe('24/4')
  expect(matchAnswer(date, '24/0', '24/4')).toBe('24/04')
  expect(matchAnswer(date, '25')).toBeNull()
  expect(getAnswerEndings(date, 'April 24')).toEqual(['th'])
  expect(getAnswerEndings(word('£45'), '£45')).toContain(' pounds')
})

test('no wrong answer of the dictionary is one of another entry', () => {
  // Only the numbers of a day and a month can be read both ways: 4/7 is July 4th, and April 7th in Britain.
  const spellings = new Map<string, string>()
  const doubled = words.flatMap((entry) =>
    getAnswerSpellings(entry)
      .filter((text) => !/^\d+\/\d+/.test(text))
      .flatMap((text) => {
        const other = spellings.get(text)
        spellings.set(text, entry.name)
        return other && other !== entry.name ? [text] : []
      }),
  )
  expect(doubled).toEqual([])
})

test('every answer has its sound on this site, and no sound is left over', () => {
  const files = new Set(readdirSync('public/sounds/en'))
  expect(words.filter(({ name }) => !files.has(toSoundFile(name))).map(({ name }) => name)).toEqual([])
  expect(files.size).toBe(words.length)
})

test('a phone has a row of digits, and takes every spelling with its letters and digits', () => {
  const layout = createLayout(390, 50, { alphabet: 'digits' })
  expect(keyAt(layout, layout.keys['7'].x, 25)).toBe('7')
  expect(keyAt(layout, layout.keys.m.x, 175)).toBe('m')
  expect(keyAt(layout, 200, 201)).toBeNull()
  expect(isNeighbour('9', 'o')).toBe(true)
  expect(isNeighbour('9', 'l')).toBe(false)

  const type = (entry: Answer, keys: string) => {
    const respell = (input: string) => matchAnswerKeys(entry, input)
    const typing = new WordTyping(entry.name, false, undefined, undefined, 3, respell, true)
    Array.from(keys).forEach((key, index) => typing.type(key, index * 200))
    return typing
  }
  const failed = words.flatMap((entry) => {
    // Without its sign, 2/1 would be the beginning of 21.
    const spellings = getAnswerSpellings(entry).filter((text) => !['1/2', '2/1', '2/9'].includes(text))
    const keys = spellings.map((text) => text.toLowerCase().replace(/[^a-z\d]/g, ''))
    // "St" can still become "Street".
    return keys.filter((text) => {
      const typing = type(entry, text)
      return typing.wrongCount > 0 || (!typing.isDone && !/[a-z]$/.test(text))
    })
  })
  expect(failed).toEqual([])
  expect(type(words[0], '940').wrongCount).toBe(1)
  const january = { ...word('2 January', 'the second of January'), trans: [] }
  expect(type(january, '21').isDone).toBe(false)
  expect(type(january, '0201').isDone).toBe(true)
  expect(type({ ...word('3 May', 'the third of May'), trans: [] }, '35').isDone).toBe(true)
})
