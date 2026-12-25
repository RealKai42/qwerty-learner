import type { ChapterResult, DonationHistory, PracticeStats } from '@/components/Donation/rules'
import { EMPTY_HISTORY, chooseInvite } from '@/components/Donation/rules'
import { expect, test } from '@playwright/test'

const DAY = 86_400_000
const NOW = new Date(2026, 5, 15, 20).getTime()

const chapter: ChapterResult = { words: 20, practicedWords: 20, wrongWords: 3, accuracy: 90, wpm: 40 }
const sentences: ChapterResult = { ...chapter, isSentences: true }
const article: ChapterResult = { ...sentences, article: 'first' }
const stats: PracticeStats = { chapters: 60, words: 1200, sentences: 300, practiceDays: 20, streak: 1 }

const decide = (history: Partial<DonationHistory>, { result = chapter, now = NOW, practice = stats } = {}) =>
  chooseInvite(practice, result, { ...EMPTY_HISTORY, ...history }, now)
const isInvited = (...args: Parameters<typeof decide>) => 'scene' in decide(...args)

for (const [title, result] of Object.entries({ words: chapter, sentences, article })) {
  test(`${title}: at most one invitation in three days`, () => {
    expect(isInvited({}, { result })).toBe(true)
    expect([0, 1, 2, 3, 4].map((days) => isInvited({ lastShownAt: NOW - days * DAY }, { result }))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ])
  })
}

test('the days are the ones of the calendar', () => {
  const evening = new Date(2026, 5, 12, 23, 50).getTime()
  expect(isInvited({ lastShownAt: evening }, { now: new Date(2026, 5, 14, 23, 59).getTime() })).toBe(false)
  expect(isInvited({ lastShownAt: evening }, { now: new Date(2026, 5, 15, 0, 1).getTime() })).toBe(true)
})

test('someone who has closed six invitations in a row gets one a week', () => {
  const history = (days: number, dismissals: number) => ({ lastShownAt: NOW - days * DAY, dismissals })
  expect(isInvited(history(3, 5))).toBe(true)
  expect([3, 6, 7].map((days) => isInvited(history(days, 6)))).toEqual([false, false, true])
})

test('no invitation for 30 days after a donation, whatever is reached', () => {
  const milestone = { ...stats, words: 5000 }
  const invitedAfter = (days: number) => isInvited({ supports: [{ at: NOW - days * DAY, amount: 12 }] }, { practice: milestone })
  expect([0, 1, 7, 29, 30].map(invitedAfter)).toEqual([false, false, false, false, true])
})

test('the last donation counts, not the first', () => {
  const supports = [{ at: NOW - 100 * DAY }, { at: NOW - 2 * DAY }]
  expect(decide({ supports })).toEqual({ reason: 'supported', days: 28 })
})

test('a supporter is only invited at milestones, and a week apart', () => {
  const supports = [{ at: NOW - 60 * DAY }]
  const shown = { 'words:1000': 1, 'days:14': 1, 'sentences:200': 1 }
  for (const result of [chapter, sentences, article, { ...chapter, wrongWords: 0 }, { ...sentences, wrongWords: 0 }]) {
    expect(decide({ supports, shown }, { result })).toEqual({ reason: 'noScene' })
  }
  const practice = { ...stats, words: 2000 }
  expect(isInvited({ supports, shown, lastShownAt: NOW - 6 * DAY }, { practice })).toBe(false)
  expect(isInvited({ supports, shown, lastShownAt: NOW - 7 * DAY }, { practice })).toBe(true)
})

test('no invitation while the user has asked for a month without them', () => {
  expect(decide({ mutedUntil: NOW + 3 * DAY })).toEqual({ reason: 'muted', days: 3 })
  expect(isInvited({ mutedUntil: NOW - 1 })).toBe(true)
})

test('someone new is not invited before five chapters, or as many sentences', () => {
  const isNew = (chapters: number, sentenceCount: number) => {
    const decision = decide({}, { practice: { chapters, words: chapters * 20, sentences: sentenceCount, practiceDays: 1, streak: 1 } })
    return 'reason' in decision && decision.reason === 'new'
  }
  expect([isNew(4, 0), isNew(4, 19), isNew(4, 20), isNew(5, 0)]).toEqual([true, true, false, false])
})

test('nobody is invited after skipping more than half of the words', () => {
  expect(decide({}, { result: { ...chapter, practicedWords: 9 } })).toEqual({ reason: 'skipped' })
  expect(isInvited({}, { result: { ...chapter, practicedWords: 10 } })).toBe(true)
})

test('the strongest moment is chosen, and each milestone only once', () => {
  const finishedDictionary = { id: 'cet4', name: 'CET-4', chapters: 131 }
  const result = { ...chapter, finishedDictionary }
  const chosen: string[] = []
  const shown: Record<string, number> = {}
  for (;;) {
    const decision = decide({ shown }, { result, practice: { ...stats, streak: 7 } })
    if (!('scene' in decision)) break
    chosen.push(decision.scene.key)
    shown[decision.scene.key] = NOW
  }
  expect(chosen).toEqual(['dictionary:cet4', 'words:1000', 'streak:7', 'days:14', 'chapters:60'])
})

test('a year of daily practice never brings two invitations within three days, or the same milestone twice', () => {
  // Every kind of practice, many times a day, by someone who closes the invitation or lets it go.
  for (const willDismiss of [true, false]) {
    const history: DonationHistory = { ...EMPTY_HISTORY, shown: {} }
    const invitedAt: number[] = []
    const keys: string[] = []
    const total = { chapters: 0, words: 0, sentences: 0, practiceDays: 0, streak: 0 }
    for (let day = 0; day < 365; day++) {
      total.practiceDays += 1
      total.streak += 1
      for (let hour = 8; hour < 24; hour += 2) {
        const now = new Date(2026, 0, 1 + day, hour).getTime()
        const result = [chapter, sentences, { ...article, article: `${day}` }, { ...chapter, wrongWords: 0 }][(hour / 2 + day) % 4]
        if (result.isSentences) total.sentences += 20
        else Object.assign(total, { chapters: total.chapters + 1, words: total.words + 20 })

        const decision = chooseInvite(total, result, history, now)
        if (!('scene' in decision)) continue
        invitedAt.push(day)
        if (decision.scene.key !== 'perfect') keys.push(decision.scene.key)
        history.shown[decision.scene.key] = now
        history.lastShownAt = now
        if (willDismiss) history.dismissals += 1
      }
    }
    const gaps = invitedAt.slice(1).map((day, i) => day - invitedAt[i])
    expect(Math.min(...gaps)).toBe(3)
    if (willDismiss) expect(Math.min(...gaps.slice(5))).toBe(7)
    expect(new Set(keys).size).toBe(keys.length)
  }
})
