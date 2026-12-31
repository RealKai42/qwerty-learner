import {
  addWords,
  beginChoice,
  changeWords,
  finishWords,
  followDictionary,
  getCurrentWords,
  getSectionWords,
  getSections,
  findNextToLearn,
  getLooked,
  getStarts,
  goOn,
  goToUnit,
  learnLooked,
  leaveChoice,
  leaveResult,
  moveToText,
  readAgain,
  restartStudy,
  startLearning,
  startText,
  toTextStudy,
} from '../../src/pages/Articles/study/study'
import type { IStudy } from '../../src/utils/db/study'
import { isStudy } from '../../src/utils/db/study'
import { expect, test } from '@playwright/test'

const lines = ['The privy man.', 'A riotous day.', 'It was foul.', 'No new word.', 'A flabby cat.', 'The constructor left.'].map(
  (text, id) => ({ id, text }),
)
const toWord = (name: string, line: number, form = name) => ({ name, line, form, at: lines[line].text.indexOf(form) })
const words = [toWord('privy', 0), toWord('riotous', 1), toWord('foul', 2), toWord('flabby', 4), toWord('constructor', 5)]
/** Three sections: two words, one word and none, and two words. */
const start = () => startLearning({ words, starts: [0, 2, 4], dict: 'my-abcdef' }, lines)
const namesOf = (list: { name: string }[]) => list.map(({ name }) => name)
const learn = (study: IStudy, missed: string[] = []) => leaveResult(finishWords(study, lines, missed), lines)

test('goes through the words and the text of each section to the end', () => {
  let study = start()
  expect(getSections(study, lines)).toEqual([
    [0, 2],
    [2, 4],
    [4, 6],
  ])
  const seen: string[] = []
  for (let i = 0; study.step !== 'end' && i < 20; i++) {
    expect(isStudy(JSON.parse(JSON.stringify(study)))).toBe(true)
    seen.push(study.step === 'words' ? namesOf(getCurrentWords(study, lines)).join() : `text ${study.unit}`)
    study = study.step === 'words' ? learn(study) : goOn(study, lines)
  }
  expect(seen).toEqual(['privy,riotous', 'text 0', 'foul', 'text 1', 'flabby,constructor', 'text 2'])
})

test('a section without a new word begins with its text, and a word that every object has is one', () => {
  const study = startLearning({ words: [words[4]], starts: [0, 4], dict: undefined }, lines)
  expect(study.step).toBe('text')
  expect(goOn(study, lines)).toMatchObject({ step: 'words', unit: 1 })
})

test('the words that were looked up come back to the same place in the text', () => {
  const reading: IStudy = { ...learn(start()), seen: 1, looked: [toWord('day', 1)] }
  const learning = learnLooked(reading, lines)
  expect(namesOf(getCurrentWords(learning, lines))).toEqual(['day'])
  const back = learn(learning)
  expect(back).toMatchObject({ step: 'text', unit: 0, seen: 1, results: { day: 'ok', privy: 'ok' } })
  expect(back.extra).toBeUndefined()
  expect(back.looked).toEqual([])
})

test('many looked up words are learned in parts, and none is lost', () => {
  const looked = Array.from({ length: 20 }, (_, i) => ({ name: `word${i}`, line: 0, at: 4, form: 'privy' }))
  const learning = learnLooked({ ...startText([0], lines, []), looked }, lines)
  expect(getCurrentWords(learning, lines)).toHaveLength(16)
  expect(learn(learning).looked).toHaveLength(4)
  expect(learning.words).toHaveLength(20)
})

test('leaving the rest of the words out leads to the text at once', () => {
  expect(finishWords(start(), lines, ['riotous'], [])).toMatchObject({ step: 'text', results: { privy: 'ok', riotous: 'missed' } })
  // What was not even copied is still to be learned.
  expect(finishWords(start(), lines, ['privy'], ['riotous'])).toMatchObject({ step: 'text', results: { privy: 'missed' } })
})

test('another section is there at once, and its words are not asked', () => {
  const second = goOn(learn(start()), lines)
  const first = goToUnit(second, 0)
  expect(first).toMatchObject({ unit: 0, step: 'text' })
  expect(goOn(first, lines)).toMatchObject({ unit: 1, step: 'words' })
})

test('the typing stops before the next section with new words, but not for someone who goes on without them', () => {
  const reading = learn(start())
  expect(findNextToLearn(reading, lines)).toBe(2)
  expect(findNextToLearn({ ...reading, results: { ...reading.results, foul: 'ok' } }, lines)).toBe(4)
  expect(findNextToLearn({ ...reading, isWithoutWords: true }, lines)).toBeUndefined()
  expect(goOn({ ...reading, isWithoutWords: true }, lines, { canLearn: false })).toMatchObject({ unit: 1, step: 'text' })
})

test('the words that were looked up are those of the section, and all of them at the end', () => {
  const looked = [toWord('day', 1), toWord('cat', 4)]
  const reading: IStudy = { ...learn(start()), looked }
  expect(namesOf(getLooked(reading, lines))).toEqual(['day'])
  const end: IStudy = { ...reading, step: 'end', unit: 2, end: { round: 'a', mode: 'copy', kind: 'read' } }
  expect(namesOf(getLooked(end, lines))).toEqual(['day', 'cat'])
  // Their practice leads back to the end.
  const done = learn(learnLooked(end, lines))
  expect(done).toMatchObject({ step: 'end', looked: [], end: { round: 'a', kind: 'read', isPracticed: true } })
  expect(isStudy(JSON.parse(JSON.stringify(done)))).toBe(true)
})

test('an article from before goes on with the typing in its section, and only the text comes once more', () => {
  const study = toTextStudy(undefined, lines, [0, 2, 4], 3)
  expect(study).toMatchObject({ step: 'text', view: 'type', unit: 1, words: [] })
  expect(getStarts(study, lines)).toEqual([0, 2, 4])
  const again = readAgain({ ...learn(start()), step: 'end', unit: 2 }, 'read')
  expect(again).toMatchObject({ step: 'text', view: 'read', unit: 0, results: { privy: 'ok' } })
})

test('from the start, all words are new again', () => {
  expect(restartStudy(goOn(learn(start()), lines), lines)).toMatchObject({ unit: 0, step: 'words', results: {} })
})

test('without the last word of its section, the text is next', () => {
  const study = changeWords(start(), lines, { words: words.slice(2), starts: [0, 2, 4] })
  expect(study.step).toBe('text')
})

test.describe('after the text was edited', () => {
  const second = goOn(learn(start()), lines)

  test('the words and the sections stay with their sentences', () => {
    const edited = [{ id: 90, text: 'A new start.' }, ...lines]
    const study = moveToText(second, lines, edited)
    expect(study.words).toEqual(second.words)
    expect(getSections(study, edited)).toEqual([
      [0, 3],
      [3, 5],
      [5, 7],
    ])
    expect(study.unit).toBe(1)
  })

  test('a word goes to another sentence that has it, and is gone when none has', () => {
    const edited = [{ id: 91, text: 'The fowl and a foul privy man.' }, ...lines.slice(3)]
    const study = moveToText(second, lines, edited)
    expect(study.words.find(({ name }) => name === 'foul')).toEqual({ name: 'foul', line: 91, at: 15, form: 'foul' })
    expect(namesOf(study.words)).toEqual(['privy', 'foul', 'flabby', 'constructor'])
    // The section of "foul" begins later now.
    expect(getSections(study, edited)).toEqual([
      [0, 1],
      [1, 2],
      [2, 4],
    ])
  })

  test('sections at the end can be empty, and are left out', () => {
    const edited = lines.slice(0, 3)
    const study = moveToText(second, lines, edited)
    expect(getSections(study, edited)).toEqual([
      [0, 2],
      [2, 3],
      [3, 3],
    ])
    expect(goOn({ ...study, step: 'text' }, edited).step).toBe('end')
  })
})

test('the words follow what the user changes in the dictionary', () => {
  const study = { ...learn(start()), step: 'text' as const }
  const names = new Set(['privee', 'riotous', 'foul', 'flabby'])
  const next = followDictionary(study, lines, names, (name) => (name === 'privy' ? 'privee' : undefined))
  expect(namesOf(getSectionWords(next, lines))).toEqual(['privee', 'riotous'])
  expect(next.results).toMatchObject({ privee: 'ok' })
  expect(namesOf(next.words)).not.toContain('constructor')
  expect(followDictionary(study, lines, new Set(namesOf(words)), () => undefined)).toBe(study)
})

test.describe('in the middle of the practice', () => {
  const practice: IStudy = { ...start(), play: { pass: 2, queue: ['riotous'], missed: ['privy'] } }
  const follow = (names: string[], getNewName: (name: string) => string | undefined = () => undefined) =>
    followDictionary(practice, lines, new Set(names), getNewName)

  test('a word that is deleted or renamed in the dictionary does not stop it', () => {
    const renamed = follow(['privy', 'riot', 'foul', 'flabby', 'constructor'], (name) => (name === 'riotous' ? 'riot' : undefined))
    expect(renamed.play).toEqual({ pass: 2, queue: ['riot'], missed: ['privy'] })
    // It was the last one.
    const done = follow(['privy', 'foul', 'flabby', 'constructor'])
    expect(done).toMatchObject({ step: 'result', results: { privy: 'missed' } })
  })

  test('another sentence elsewhere keeps the place, and its new word is copied too', () => {
    const copying: IStudy = { ...start(), play: { pass: 1, queue: ['riotous'], missed: [] } }
    const edited = [{ id: 95, text: 'The very privy man.' }, ...lines.slice(1)]
    expect(moveToText(copying, lines, edited).play).toEqual(copying.play)
    const more = changeWords(copying, lines, { words: [toWord('man', 0), ...words], starts: copying.starts })
    expect(more.play).toEqual({ pass: 1, queue: ['riotous', 'man'], missed: [] })
    expect(changeWords(practice, lines, { words: [toWord('man', 0), ...words], starts: practice.starts }).play).toBeUndefined()
  })
})

test('the words of a section that are all replaced by new ones are still learned first', () => {
  const edited = [{ id: 90, text: 'A gaunt man.' }, ...lines.slice(2)]
  const moved = moveToText(start(), lines, edited)
  expect(moved.step).toBe('text')
  const added = [{ name: 'gaunt', line: 90, at: 2, form: 'gaunt' }]
  const withIt = { ...moved, starts: [90, 2, 4] }
  expect(addWords(withIt, edited, added, true)).toMatchObject({ step: 'words' })
  // Whoever reads goes on with it.
  expect(addWords(withIt, edited, added, false).step).toBe('text')
  expect(addWords({ ...withIt, seen: 90 }, edited, added, true).step).toBe('text')
  // The sentence is gone again.
  expect(addWords(withIt, lines, added, true)).toBe(withIt)
})

test('a look at the words brings the step of before back', () => {
  const study = startText([0], lines, ['privy'])
  const choosing = beginChoice(study)
  expect(choosing.step).toBe('new')
  expect(isStudy(choosing)).toBe(true)
  expect(beginChoice(choosing)).toBe(choosing)
  expect(leaveChoice(choosing)).toEqual(study)
  expect(leaveChoice(beginChoice())).toMatchObject({ step: 'new' })
})
