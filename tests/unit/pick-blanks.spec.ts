import { pickBlanks } from '@/pages/Articles/pickBlanks'
import { SentenceTyper } from '@/pages/Sentence/SentenceTyper'
import { PhoneTyper } from '@/pages/Sentence/phone/PhoneTyper'
import { expect, test } from '@playwright/test'

const g = globalThis as unknown as { window?: unknown }
g.window ??= { setTimeout, clearTimeout }

/** The words that are hidden, on a computer and on a phone. */
function hide(text: string, targets: string[], missed: string[] = []) {
  const line = () => ({ text, blanks: pickBlanks(text, missed, targets), hides: 'blanks' as const })
  const typer = new SentenceTyper([line()], () => ({ onMistake: 'clear', isStrict: false }), {})
  const phone = new PhoneTyper([line()], {}, (task) => task())
  const hidden = typer.words.filter((word) => typer.isHidden(word)).map(({ text }) => text)
  expect(phone.words.filter(({ isCovered }) => isCovered).map(({ text }) => text)).toEqual(hidden)
  return { hidden, typer, phone }
}

test('only the words of a phrase are hidden, not the same words elsewhere', () => {
  const text = 'Tom would like to play the guitar at the school party.'
  expect(hide(text, ['play the guitar']).hidden).toEqual(['play', 'the', 'guitar'])
  expect(hide('"Once upon a time," he said, "a hunter saw a lion."', ['once upon a time', 'hunter']).hidden).toEqual([
    '"Once',
    'upon',
    'a',
    'time,"',
    'hunter',
  ])
})

test('a word is hidden wherever it is, and so is a word that the user missed', () => {
  expect(hide('The bell rang, and the other bell fell.', ['bell']).hidden).toEqual(['bell', 'bell'])
  expect(hide('We play the guitar at the party.', ['guitar'], ['the']).hidden).toEqual(['the', 'guitar', 'the'])
  expect(hide('In the 1980s, he had the MP3.', ['the 1980s', 'mp3'], ['had']).hidden).toEqual(['the', '1980s,', 'had', 'MP3.'])
})

test('words that are missed later are hidden too, and the phrase stays hidden', () => {
  const { typer, phone } = hide('We play the guitar at the party.', ['play the guitar'])
  typer.addBlanks(0, ['party'])
  phone.addBlanks(0, ['party'])
  expect(typer.words.filter((word) => typer.isHidden(word)).map(({ text }) => text)).toEqual(['play', 'the', 'guitar', 'party.'])
  expect(phone.words.filter(({ isCovered }) => isCovered).map(({ text }) => text)).toEqual(['play', 'the', 'guitar', 'party.'])
})

test('places are counted in each sentence, also after a dash or a number', () => {
  const lines = ['We play - at 5 - the piano.', 'At 5 - or 6 - we play the guitar at the party.', 'The end.'].map((text) => ({
    text,
    blanks: pickBlanks(text, [], ['play the guitar']),
    hides: 'blanks' as const,
  }))
  const typer = new SentenceTyper([...lines], () => ({ onMistake: 'clear', isStrict: false }), {})
  const phone = new PhoneTyper([...lines], {}, (task) => task())
  const hidden = () => typer.words.flatMap((word) => (typer.isHidden(word) ? [`${word.line} ${word.text}`] : []))
  const covered = () => phone.words.flatMap(({ isCovered, line, text }) => (isCovered ? [`${line} ${text}`] : []))
  expect(hidden()).toEqual(['1 play', '1 the', '1 guitar'])
  expect(covered()).toEqual(hidden())
  typer.addBlanks(2, [1])
  phone.addBlanks(2, [1])
  expect(hidden()).toEqual(['1 play', '1 the', '1 guitar', '2 end.'])
  expect(covered()).toEqual(hidden())
})

test('a text in another language hides one word, or two of a long sentence', () => {
  const pick = (text: string, targets: string[], missed: string[] = []) =>
    pickBlanks(text, missed, targets, true).map((blank) => text.split(' ')[blank as number])
  expect(pick('Der Hund sieht das Haus.', ['hund', 'haus', 'sieht'])).toEqual(['sieht'])
  expect(pick('Der Hund sieht das Haus.', ['hund', 'haus', 'sieht'], ['hund'])).toEqual(['Hund'])
  expect(pick('Ein Haus ist ein Haus.', ['haus', 'ist'])).toEqual(['Haus', 'Haus.'])
  expect(pick('Ich habe Covid-19.', ['covid-19'])).toEqual(['Covid-19.'])
})
