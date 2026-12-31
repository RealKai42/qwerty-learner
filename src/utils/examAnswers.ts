import type { LanguageType, Word } from '@/typings'

/**
 * Answers of a listening test: times, dates, prices, numbers, addresses and names. `name` is the answer as it is best written,
 * and `notation` is what is read. The examiners take more than one way to write most of them, and so does a dictation.
 */
export const isExamAnswer = (word: Pick<Word, 'notation'> | undefined, language: LanguageType) =>
  language === 'en' && Boolean(word?.notation)

/** A break this long after "27 Bridge St" says that it does not become "Street", in milliseconds. */
export const SHORT_ANSWER_BREAK = 1500

/** The dictionary with them. Digits do not fit on the cards, which ask for letters, so its words do not come there. */
export const EXAM_ANSWERS_DICT = 'ielts-listening-answers'

/** The meaning of a word. The first line of an answer says only what it is, as the rest is what is read, and would give it away. */
export function getMeaning(word: Pick<Word, 'notation' | 'trans'>, language: LanguageType, isAnswerHidden: boolean): string {
  if (!isExamAnswer(word, language)) return word.trans.join('；')
  return isAnswerHidden ? word.trans[0] : word.trans.join('：')
}

const MONTHS = 'January February March April May June July August September October November December'.split(' ')
const SHORT_MONTHS: Record<string, string[]> = {
  ...Object.fromEntries(MONTHS.filter((name) => name.length > 4).map((name) => [name, [name.slice(0, 3)]])),
  June: ['Jun'],
  July: ['Jul'],
  September: ['Sept', 'Sep'],
}
/** What people write in place of the last word of a street. */
const STREETS: Record<string, string[]> = {
  Road: ['Rd'],
  Street: ['St'],
  Avenue: ['Ave', 'Av'],
  Lane: ['Ln'],
  Drive: ['Dr'],
  Crescent: ['Cres'],
  Place: ['Pl'],
  Terrace: ['Ter'],
  Gardens: ['Gdns'],
}

const pad = (number: number) => String(number).padStart(2, '0')

function toOrdinal(day: number): string {
  const isTeen = day > 10 && day < 20
  return `${day}${(!isTeen && ['', 'st', 'nd', 'rd'][day % 10]) || 'th'}`
}

function spellTime(time: string, reading: string): string[] {
  const [, hour, minute, half = ''] = time.match(/^(\d+):(\d\d)(?: ([ap])m)?$/) ?? []
  if (!hour) return []
  const clocks = [`${hour}:${minute}`, `${hour}.${minute}`, `${pad(Number(hour))}:${minute}`, `${pad(Number(hour))}.${minute}`]
  if (half) {
    if (minute === '00') clocks.push(hour, pad(Number(hour)))
    return clocks.flatMap((clock) =>
      [' ', ''].flatMap((space) => [`${half}m`, `${half}.m.`, `${half}.m`].map((end) => clock + space + end)),
    )
  }
  // "9" alone is not enough for nine o'clock.
  return [...clocks, ...(minute === '00' ? [`${hour} o'clock`] : []), reading]
}

function spellDate(date: string): string[] {
  const [, number, name, year] = date.match(/^(\d+) ([A-Z][a-z]+)(?: (\d{4}))?$/) ?? []
  const month = MONTHS.indexOf(name) + 1
  if (!month) return []
  const day = Number(number)
  const ordinal = toOrdinal(day)
  const names = [name, ...(SHORT_MONTHS[name] ?? []).flatMap((short) => [short, `${short}.`])]
  const inWords = names.flatMap((month) => [
    `${day} ${month}`,
    `${ordinal} ${month}`,
    `${ordinal} of ${month}`,
    `the ${ordinal} of ${month}`,
    `${month} ${day}`,
    `${month} ${ordinal}`,
    `${month} the ${ordinal}`,
  ])
  const inNumbers = [day, pad(day)].flatMap((d) => [month, pad(month)].flatMap((m) => [`${d}/${m}`, `${m}/${d}`]))
  if (!year) return [...inWords, ...inNumbers]
  return [
    ...inWords.flatMap((text) => [`${text} ${year}`, `${text}, ${year}`]),
    ...inNumbers.flatMap((text) => [`${text}/${year}`, `${text}/${year.slice(2)}`]),
  ]
}

function spellMoney(money: string): string[] {
  const [, sign, amount] = money.match(/^([£$])([\d,.]+)$/) ?? []
  if (!sign) return []
  const amounts = Array.from(new Set([amount, amount.replaceAll(',', '')]))
  const numbers = amount.includes('.') ? amounts : amounts.flatMap((number) => [number, `${number}.00`])
  return numbers.flatMap((number) => [`${sign}${number}`, `${sign}${number} ${sign === '£' ? 'pounds' : 'dollars'}`])
}

function spellAddress(address: string): string[] {
  const [, start, street] = address.match(/^(.+) ([A-Z][a-z]+)$/) ?? []
  const short = street && /\d/.test(start) ? (STREETS[street] ?? []) : []
  return [street, ...short.flatMap((end) => [end, `${end}.`])]
    .filter(Boolean)
    .map((end) => `${start} ${end}`)
    .flatMap((text) => (text.includes(',') ? [text, text.replace(',', '')] : [text]))
}

/** Numbers and codes with their spaces, and without any of them. */
function spellCode(code: string): string[] {
  if (!/^[A-Z\d ]*\d[A-Z\d ]*$/.test(code)) return []
  return code
    .split(' ')
    .reduce<string[]>((starts, part) => starts.flatMap((start) => (start ? [`${start} ${part}`, start + part] : [part])), [''])
}

const cache = new Map<string, string[]>()

/** All that is right for an answer, with its own spelling first. */
export function getAnswerSpellings({ name, notation = '' }: Pick<Word, 'name' | 'notation'>): string[] {
  const key = `${name}\t${notation}`
  const known = cache.get(key)
  if (known) return known
  const spellings = Array.from(
    new Set([name, ...[spellTime(name, notation), spellDate(name), spellMoney(name), spellAddress(name), spellCode(name)].flat()]),
  )
  cache.set(key, spellings)
  return spellings
}

const startsWith = (text: string, start: string) => text.toLowerCase().startsWith(start.toLowerCase())

/** The spelling that begins with the input, or null when none does. The one in use stays as long as it can. */
export function matchAnswer(word: Pick<Word, 'name' | 'notation'>, input: string, current = word.name): string | null {
  return [current, ...getAnswerSpellings(word)].find((text) => startsWith(text, input)) ?? null
}

const toKeys = (text: string) => text.replace(/[^a-z\d]/gi, '').toLowerCase()

/**
 * What can be typed on a phone, whose keys have letters and digits only. The signs come by themselves. Without the sign, 2/1 would be
 * the beginning of 21.
 */
const getKeySpellings = (word: Pick<Word, 'name' | 'notation'>) => getAnswerSpellings(word).filter((text) => !/^\d\/\d(?:\/|$)/.test(text))

/** The same as `matchAnswer` for a phone. */
export function matchAnswerKeys(word: Pick<Word, 'name' | 'notation'>, input: string): string | null {
  return getKeySpellings(word).find((text) => startsWith(toKeys(text), toKeys(input))) ?? null
}

/** The spelling that these keys give in full. */
export const findAnswer = (word: Pick<Word, 'name' | 'notation'>, input: string) =>
  getKeySpellings(word).find((text) => toKeys(text) === toKeys(input))

/** What may still be typed after a finished answer: the `th` of "April 24th", or the "pounds" of "£45 pounds". */
export const getAnswerEndings = (word: Pick<Word, 'name' | 'notation'>, typed: string): string[] =>
  getAnswerSpellings(word).flatMap((text) => (text.length > typed.length && startsWith(text, typed) ? [text.slice(typed.length)] : []))

/** The same for the keys of a phone. */
export const getKeyEndings = (word: Pick<Word, 'name' | 'notation'>, typed: string): string[] =>
  getAnswerEndings(word, typed).map(toKeys).filter(Boolean)

/** How long after an answer they may begin, and may come one after the other, in milliseconds. */
export const ENDING_TIME = 700

/** The sign of the money. It is often printed on the answer sheet, and some keyboards do not have a £, so it may be left out. */
export const getMoneySign = (text: string) => text.match(/^[£$](?=\d)/)?.[0] ?? ''
