import type { ICardRecord } from '@/utils/db/cards'
import { readGivenAnswers } from '@/utils/memorize/answers'
import { listLearned, searchLearned } from '@/utils/memorize/learned'
import type { StudiedWord } from '@/utils/memorize/plan'
import { countNewWords, estimateDays, makePlan, pickReviews, putBack } from '@/utils/memorize/plan'
import type { DayResult } from '@/utils/memorize/schedule'
import {
  addPractice,
  answer,
  getPracticeResults,
  isReadyToSpell,
  previewDays,
  readRecall,
  replay,
  uniteResults,
} from '@/utils/memorize/schedule'
import { toDay } from '@/utils/review/schedule'
import { expect, test } from '@playwright/test'

const TODAY = 20_000
const right = (day: number): DayResult => ({ day, isRecalled: true })
const wrong = (day: number): DayResult => ({ day, isRecalled: false })

/** The days between the answers of a user who always comes on the due day. */
function intervals(first: DayResult[], count: number) {
  let state = replay(first)
  const days: number[] = []
  for (let i = 0; i < count && state; i++) {
    days.push(state.dueDay - state.lastDay)
    state = answer(state, state.dueDay, true)
  }
  return days
}

test('a remembered word stays away longer each time, and a forgotten one is back the next day', () => {
  expect(intervals([right(TODAY)], 4)).toEqual([3, 14, 57, 196])
  expect(intervals([wrong(TODAY)], 5)).toEqual([1, 3, 8, 22, 54])
})

test('no word stays away for much more than a year', () => {
  // The algorithm adds a day to keep the answers apart.
  expect(Math.max(...intervals([right(TODAY)], 12))).toBeLessThanOrEqual(366)
})

test('one mistake does not send a well known word back to the start', () => {
  const state = replay([right(0), right(3), right(17), right(74)])
  const { forgotten, recalled } = previewDays(state, 270)
  expect(recalled).toBeGreaterThan(300)
  expect(forgotten).toBeGreaterThan(previewDays(undefined, 270).forgotten)
  expect(forgotten).toBeLessThan(30)
})

test('the preview says what the answer does', () => {
  const state = replay([wrong(10), right(11)])
  const preview = previewDays(state, 14)
  expect(answer(state, 14, true).dueDay - 14).toBe(preview.recalled)
  expect(answer(state, 14, false).dueDay - 14).toBe(preview.forgotten)
})

test('a word is typed from memory once it was remembered twice', () => {
  expect(isReadyToSpell(undefined)).toBe(false)
  expect(isReadyToSpell(replay([right(0)]))).toBe(false)
  expect(isReadyToSpell(replay([right(0), right(3)]))).toBe(true)
  expect(isReadyToSpell(replay([right(0), right(3), wrong(17)]))).toBe(false)
})

test.describe('the practice in the chapters', () => {
  const copied = { wrongCount: 0 }
  const recalled = { wrongCount: 0, dictation: 'hideAll' } as const

  test('only typing from memory says something, and one slip is free', () => {
    expect(readRecall(copied)).toBeUndefined()
    expect(readRecall({ wrongCount: 5 })).toBeUndefined()
    expect(readRecall(recalled)).toBe(true)
    expect(readRecall({ ...recalled, wrongCount: 1 })).toBe(true)
    expect(readRecall({ ...recalled, wrongCount: 2 })).toBe(false)
    expect(readRecall({ ...recalled, isPeeked: true })).toBe(false)
    // Only heard, and maybe never understood.
    expect(readRecall({ ...recalled, isListening: true })).toBeUndefined()
    expect(readRecall({ ...recalled, wrongCount: 5, isListening: true })).toBeUndefined()
  })

  test('typing a word in view, however often, is no result', () => {
    let history = addPractice(undefined, copied, 0)
    for (let day = 1; day < 30; day++) history = addPractice(history, copied, day)
    expect(getPracticeResults(history)).toEqual([])
    expect(history).toMatchObject({ firstDay: 0, lastDay: 29 })
  })

  test('the first try of a day counts, but not on the day that the word was met', () => {
    let history = addPractice(undefined, copied, 0)
    history = addPractice(history, recalled, 0)
    history = addPractice(history, { ...recalled, wrongCount: 3 }, 2)
    history = addPractice(history, recalled, 2)
    expect(getPracticeResults(history)).toEqual([wrong(2)])
  })

  test('older records can come behind newer ones, as after a merge', () => {
    let history = addPractice(undefined, recalled, 10)
    history = addPractice(history, recalled, 20)
    history = addPractice(history, recalled, 15)
    history = addPractice(history, copied, 3)
    expect(getPracticeResults(history)).toEqual([right(10), right(15), right(20)])
    expect(history).toMatchObject({ firstDay: 3, lastDay: 20 })
  })

  test('a word that came to mind late keeps that with its day', () => {
    let history = addPractice(undefined, copied, 0)
    history = addPractice(history, recalled, 2, true)
    history = addPractice(history, { ...recalled, wrongCount: 3 }, 4, true)
    expect(getPracticeResults(history)).toEqual([{ ...right(2), isSlow: true }, wrong(4)])
  })

  test('on the same day, the card counts and not the chapter', () => {
    expect(uniteResults([right(1), right(5)], [wrong(5), right(9)])).toEqual([right(1), wrong(5), right(9)])
  })
})

test.describe('the answers that count', () => {
  const NOW = 1_800_000_000
  const HOUR = 3600
  const card = (id: string, timeStamp: number, more: Partial<ICardRecord> = {}): ICardRecord => ({
    id,
    word: 'cancel',
    dict: 'cet4',
    timeStamp,
    isRecalled: true,
    askedAs: 'look',
    ...more,
  })
  const today = toDay(new Date(NOW * 1000))

  test('one that was taken back does not', () => {
    const answers = readGivenAnswers(
      [card('a', NOW - 9), card('b', NOW - 5, { undoes: 'a' }), card('c', NOW - 2, { isRecalled: false })],
      NOW,
    )
    expect(answers).toHaveLength(1)
    expect(answers[0].isRecalled).toBe(false)
  })

  test('one from a clock that was wrong is never one of today, and stays on its day', () => {
    const future = card('z', NOW + 365 * 24 * HOUR, { word: 'remote' })
    const alone = readGivenAnswers([future], NOW)
    expect(alone[0].day).toBe(today - 1)
    const first = card('b', NOW - 5)
    const days = [0, 1, 2, 30].map((later) => {
      const answers = readGivenAnswers([first, future], NOW + later * 24 * HOUR)
      return answers.find(({ word }) => word === 'remote')?.day
    })
    expect(days).toEqual([today - 1, today, today, today])
  })

  test('the second try after midnight belongs to the first one, and the next evening does not', () => {
    const midnight = new Date(2027, 2, 3).getTime() / 1000
    const forgotten = card('a', midnight - 300, { isRecalled: false })
    const later = midnight + 40 * HOUR
    const day = toDay(new Date((midnight - 300) * 1000))
    expect(readGivenAnswers([forgotten, card('b', midnight + 300)], later).map(({ day }) => day)).toEqual([day, day])
    expect(readGivenAnswers([forgotten, card('b', midnight + 20 * HOUR)], later).map(({ day }) => day)).toEqual([day, day + 1])
    // After a right answer, the next one is another day.
    expect(readGivenAnswers([card('a', midnight - 300), card('b', midnight + 300)], later).map(({ day }) => day)).toEqual([day, day + 1])
  })
})

test.describe('the words of a day', () => {
  const due = (word: string, lastDay: number, day = TODAY): StudiedWord => ({
    word,
    dict: 'cet4',
    mistakeCount: 0,
    state: { ...(replay([right(lastDay)]) as NonNullable<ReturnType<typeof replay>>), dueDay: day },
  })
  const met = (word: string, lastPracticeDay: number, firstDay = lastPracticeDay): StudiedWord => ({
    word,
    dict: 'cet4',
    mistakeCount: 0,
    firstDay,
    lastPracticeDay,
  })
  const answered = (word: string, isRecalled: boolean, isFirstDay: boolean): StudiedWord => ({
    ...due(word, TODAY, TODAY + 1),
    today: { isRecalled, isFirstDay, askedAs: 'look' },
  })
  const fresh = Array.from({ length: 50 }, (_, i) => ({ word: `fresh${i}`, dict: 'cet4' }))
  const names = (options: Partial<Parameters<typeof makePlan>[0]>) =>
    makePlan({ studied: [], fresh, today: TODAY, newPerDay: 10, ...options }).words.map(({ word }) => word)

  test('new words are the ones of the practice first, the latest before the others', () => {
    const studied = [met('old', TODAY - 9), met('late', TODAY - 1), met('today', TODAY)].map((word) => ({ ...word, isWanted: true }))
    expect(names({ studied, newPerDay: 5 })).toEqual(['late', 'old', 'fresh0', 'fresh1', 'fresh2'])
  })

  test('the words that the user has chosen come before the others', () => {
    const studied = [met('elsewhere', TODAY - 1), met('elsewhere, long ago', TODAY - 90), { ...met('chosen', TODAY - 60), isWanted: true }]
    expect(names({ studied, fresh: fresh.slice(0, 2), newPerDay: 5 })).toEqual([
      'chosen',
      'fresh0',
      'fresh1',
      'elsewhere',
      'elsewhere, long ago',
    ])
  })

  test('with more reviews, there are fewer new words, and none only with far too many', () => {
    expect([0, 50, 55, 60, 65, 70, 100, 101].map((count) => countNewWords(10, count))).toEqual([10, 10, 8, 5, 3, 2, 2, 0])
    expect([5, 20].map((newPerDay) => countNewWords(newPerDay, newPerDay * 7))).toEqual([1, 4])
  })

  test('a word that is not due yet does not come', () => {
    expect(names({ studied: [due('later', TODAY - 1, TODAY + 1), due('now', TODAY - 3)], fresh: [] })).toEqual(['now'])
  })

  test('new and old words are mixed', () => {
    const studied = Array.from({ length: 10 }, (_, i) => due(`due${i}`, TODAY - 3))
    const kinds = makePlan({ studied, fresh, today: TODAY, newPerDay: 5 }).words.map(({ kind }) => kind)
    expect(kinds).toHaveLength(15)
    expect(kinds.join(' ')).not.toMatch(/fresh fresh/)
  })

  test('what was answered today is taken off, and a forgotten word is asked again first', () => {
    const studied = [answered('new1', true, true), answered('new2', false, true), answered('old', true, false)]
    const plan = makePlan({ studied, fresh, today: TODAY, newPerDay: 5 })
    expect(plan.words[0]).toMatchObject({ word: 'new2', again: 'look' })
    expect(plan.newCount).toBe(3)
  })

  test('the words of an article all come the day after, and take no place of a new word', () => {
    const promised = (word: string) => ({ ...met(word, TODAY - 1), promisedDay: TODAY })
    const studied = Array.from({ length: 14 }, (_, i) => promised(`word${i}`))
    const more = Array.from({ length: 5 }, (_, i) => due(`due${i}`, TODAY - 3))
    const plan = makePlan({ studied: [...studied, ...more], fresh, today: TODAY, newPerDay: 10 })
    expect(plan).toMatchObject({ reviewCount: 19, newCount: 10 })
    // The same after they were answered.
    const done = studied.map(({ word }) => ({ ...answered(word, true, true), promisedDay: TODAY }))
    expect(makePlan({ studied: [...done, ...more], fresh, today: TODAY, newPerDay: 10 })).toMatchObject({ reviewCount: 5, newCount: 10 })
    // It is too soon on the day of the article.
    const early = [{ ...met('soon', TODAY), promisedDay: TODAY + 1 }]
    expect(makePlan({ studied: early, fresh: [], today: TODAY, newPerDay: 10 }).words).toEqual([])
  })

  test('what was typed from memory in a chapter today is taken off, and a wrong one waits until tomorrow', () => {
    const typed = (word: string, dictated: StudiedWord['dictated']) => ({ ...due(word, TODAY, TODAY + 1), dictated })
    const studied = [typed('new', 'new'), typed('due', 'review'), typed('early', undefined)]
    const plan = makePlan({ studied, fresh, today: TODAY, newPerDay: 5 })
    expect(plan).toMatchObject({ newCount: 4, reviewCount: 0 })
    const reviewed = Array.from({ length: 34 }, (_, i) => typed(`done${i}`, 'review'))
    const more = [due('a', TODAY - 3), due('b', TODAY - 3)]
    expect(makePlan({ studied: [...reviewed, ...more], fresh, today: TODAY, newPerDay: 5 })).toMatchObject({ reviewCount: 1, leftCount: 1 })
  })

  test('after a chapter, the due words come before the copied ones, without those of the chapter or of the cards of today', () => {
    const studied = [
      met('copied', TODAY - 2),
      met('today', TODAY),
      answered('forgotten', false, false),
      due('later', TODAY, TODAY + 1),
      due('due', TODAY - 3),
      due('in the chapter', TODAY - 3),
      ...Array.from({ length: 80 }, (_, i) => due(`due${i}`, TODAY - 4)),
    ]
    const pick = (count: number) => pickReviews(studied, TODAY, count, new Set(['in the chapter'])).map(({ word }) => word)
    expect(pick(3)).toEqual(['due', 'due0', 'due1'])
    expect(pick(200)).toHaveLength(82)
    expect(pick(200)[81]).toBe('copied')
  })

  test('nothing is left once all is answered, also when the user has done more than that', () => {
    const studied = Array.from({ length: 14 }, (_, i) => answered(`new${i}`, true, true))
    expect(names({ studied })).toEqual([])
    expect(names({ studied, isMore: true })).toHaveLength(10)
  })

  test('after a long break, a limited number comes, without new words, and the ones first that can still be saved', () => {
    const studied = Array.from({ length: 300 }, (_, i) => due(`due${i}`, TODAY - 300 + i, TODAY - 1))
    const plan = makePlan({ studied, fresh, today: TODAY, newPerDay: 10 })
    expect(plan).toMatchObject({ isBehind: true, reviewCount: 70, newCount: 0, leftCount: 230 })
    expect(plan.words[0].word).toBe('due299')
    // The user stays behind for the rest of the day, and has done enough.
    const rest = studied.map((word, i) => (i < 230 ? word : answered(word.word, true, false)))
    expect(makePlan({ studied: rest, fresh, today: TODAY, newPerDay: 10 })).toMatchObject({ words: [], isBehind: true })
    expect(makePlan({ studied: rest, fresh, today: TODAY, newPerDay: 10, isMore: true }).reviewCount).toBe(20)
  })

  test('a forgotten word comes back after three others, or at the end', () => {
    expect(putBack(['a', 'b', 'c', 'd', 'e'], 'a')).toEqual(['b', 'c', 'd', 'a', 'e'])
    expect(putBack(['a', 'b'], 'a')).toEqual(['b', 'a'])
    expect(putBack(['a'], 'a')).toEqual(['a'])
  })
})

test.describe('how long a dictionary takes', () => {
  const learned = (...days: number[]): StudiedWord[] =>
    days.map((learnedDay, i) => ({ word: `w${i}`, dict: 'cet4', mistakeCount: 0, learnedDay }))

  test('at first with what the user has chosen, and fewer new words later on', () => {
    expect(estimateDays([], 300, 10, 1000)).toEqual({ days: 30, isMeasured: false })
    expect(estimateDays(learned(999, 1000), 2600, 10, 1000).days).toBeGreaterThan(260)
    expect(estimateDays([], 0, 10, 1000).days).toBe(0)
  })
  test('after a week, with the speed of the last days', () => {
    // 10 words in 10 days.
    expect(estimateDays(learned(...Array.from({ length: 10 }, (_, i) => 991 + i)), 50, 20, 1000)).toEqual({ days: 50, isMeasured: true })
  })
  test('a break is no slow week', () => {
    expect(estimateDays(learned(800, 801, 999, 1000), 300, 10, 1000)).toEqual({ days: 30, isMeasured: false })
    // Ten words, a week ago.
    expect(estimateDays(learned(...Array(10).fill(992)), 300, 10, 1000)).toEqual({ days: 30, isMeasured: false })
  })
})

test.describe('the list of the learned words', () => {
  const word = (name: string, lastDay: number, dueDay: number, today?: StudiedWord['today']): StudiedWord => ({
    word: name,
    dict: 'cet4',
    mistakeCount: 0,
    state: { ...(replay([right(lastDay)]) as NonNullable<ReturnType<typeof replay>>), dueDay },
    today,
  })

  test('the next ones come first, and a word that was never asked is not there', () => {
    const studied = [
      word('later', TODAY - 1, TODAY + 40),
      { word: 'copied', dict: 'cet4', mistakeCount: 0 },
      word('soon', TODAY - 3, TODAY + 1),
      word('soonToo', TODAY - 1, TODAY + 1),
      word('overdue', TODAY - 20, TODAY - 10),
      word('forgotten', TODAY, TODAY + 1, { isRecalled: false, askedAs: 'look', isFirstDay: true }),
      word('done', TODAY, TODAY + 2, { isRecalled: true, askedAs: 'look', isFirstDay: true }),
    ]
    expect(listLearned(studied, TODAY).map(({ word, days }) => [word, days])).toEqual([
      ['forgotten', 0],
      ['overdue', 0],
      ['soonToo', 1],
      ['soon', 1],
      ['done', 2],
      ['later', 40],
    ])
  })

  test('a search looks at the start of the words first, and then at the meanings', () => {
    const rows = [
      { word: 'unable', meaning: '不能的' },
      { word: 'skill', meaning: '能力' },
      { word: 'ability', meaning: '能力，able 的名词' },
      { word: 'ablest', meaning: '' },
      { word: 'Able', meaning: '能干的' },
    ]
    const find = (query: string) => searchLearned(rows, query).map(({ word }) => word)
    expect(find(' able ')).toEqual(['Able', 'ablest', 'unable', 'ability'])
    expect(find('能力')).toEqual(['skill', 'ability'])
    expect(find(' ')).toHaveLength(5)
    expect(find('xyz')).toEqual([])
  })
})
