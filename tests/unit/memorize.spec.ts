import type { StudiedWord } from '@/utils/memorize/plan'
import { makePlan, putBack } from '@/utils/memorize/plan'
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

  test('on the same day, the card counts and not the chapter', () => {
    expect(uniteResults([right(1), right(5)], [wrong(5), right(9)])).toEqual([right(1), wrong(5), right(9)])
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
    const words = names({ studied: [met('old', TODAY - 9), met('late', TODAY - 1), met('today', TODAY)], newPerDay: 5 })
    expect(words).toEqual(['late', 'old', 'fresh0', 'fresh1', 'fresh2'])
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
