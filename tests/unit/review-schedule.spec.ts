import type { WordSchedule } from '@/utils/review/schedule'
import { addRecord, correctTime, countStreak, sortDueWords, toDay } from '@/utils/review/schedule'
import { expect, test } from '@playwright/test'

const FIRST_DAY = new Date(2026, 0, 1, 12)
const noon = (day: number) => new Date(2026, 0, 1 + day, 12)

type Attempt = { day: number; hour?: number; wrongCount?: number; isPeeked?: boolean }

function practice(attempts: Attempt[]): WordSchedule {
  let schedule: WordSchedule | undefined
  for (const { day, hour = 12, wrongCount = 0, isPeeked } of attempts) {
    const timeStamp = new Date(2026, 0, 1 + day, hour).getTime() / 1000
    schedule = addRecord(schedule, { word: 'cancel', dict: 'cet4', timeStamp, wrongCount, isPeeked }, 'en')
  }
  if (!schedule) throw new Error('No attempts')
  return schedule
}

/** The day of the next review, counted from the first day. */
const dueAfter = (...attempts: Attempt[]) => practice(attempts).dueDay - toDay(FIRST_DAY)

test('a word that is always right comes back after 1, 2, 4, 7, 15 and 30 days, and is learned after that', () => {
  const days = [0, 1, 3, 7, 14, 29, 59]
  days.forEach((_, i) => {
    const due = dueAfter(...days.slice(0, i + 1).map((day) => ({ day })))
    expect(due, `after ${i + 1} reviews`).toBe(days[i + 1] ?? Infinity)
  })
})

test('a late review counts from the day it is done', () => {
  expect(dueAfter({ day: 0 }, { day: 10 })).toBe(12)
})

test('practice before the due day changes nothing', () => {
  expect(dueAfter({ day: 0 }, { day: 1 }, { day: 2 })).toBe(3)
})

test('several times on one day count once', () => {
  expect(dueAfter({ day: 0 }, { day: 1, hour: 8 }, { day: 1, hour: 9 }, { day: 1, hour: 22 })).toBe(3)
})

for (const [title, failure] of [
  ['a mistake', { wrongCount: 1 }],
  ['a look at the answer', { isPeeked: true }],
] as const) {
  test(`${title} brings the word back tomorrow, also when it is right later that day`, () => {
    const before = [{ day: 0 }, { day: 1 }, { day: 3 }]
    expect(dueAfter(...before, { day: 7, ...failure })).toBe(8)
    expect(dueAfter(...before, { day: 7, ...failure }, { day: 7, hour: 13 })).toBe(8)
    expect(dueAfter(...before, { day: 7 }, { day: 7, hour: 13, ...failure })).toBe(8)
    // And then from the first step again.
    expect(dueAfter(...before, { day: 7, ...failure }, { day: 8 })).toBe(10)
  })
}

test('all mistakes are counted', () => {
  expect(practice([{ day: 0, wrongCount: 2 }, { day: 0, wrongCount: 1 }, { day: 5 }]).mistakeCount).toBe(3)
})

test('a record from an earlier day, as from a merged backup, does not turn the last day back', () => {
  const { lastDay, dueDay } = practice([{ day: 5 }, { day: 2 }])
  expect([lastDay, dueDay]).toEqual([toDay(noon(5)), toDay(noon(6))])
})

for (const timeZone of ['Asia/Shanghai', 'America/Los_Angeles', 'Australia/Adelaide', 'UTC']) {
  test.describe(timeZone, () => {
    const old = process.env.TZ
    test.beforeAll(() => {
      process.env.TZ = timeZone
    })
    test.afterAll(() => {
      if (old === undefined) delete process.env.TZ
      else process.env.TZ = old
    })

    test('a day begins at midnight of the user', () => {
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone)
      // A whole year, with the changes to and from summer time.
      for (let day = 0; day < 365; day++) {
        const today = toDay(new Date(2026, 0, 1 + day, 0, 0))
        expect(toDay(new Date(2026, 0, 1 + day, 23, 59, 59))).toBe(today)
        expect(toDay(new Date(2026, 0, 2 + day, 0, 0))).toBe(today + 1)
      }
    })
  })
}

test('a time in the future is replaced by the one before it', () => {
  const now = Math.floor(Date.now() / 1000)
  expect(correctTime(now, 1)).toBe(now)
  // A clock that is a little fast.
  expect(correctTime(now + 3600, 1)).toBe(now + 3600)
  expect(correctTime(now + 3 * 86_400, now - 5)).toBe(now - 5)
  expect(correctTime(now + 3 * 86_400, undefined)).toBeUndefined()
})

test('recent words are reviewed first, then the ones with more mistakes', () => {
  const word = (name: string, dueDay: number, mistakeCount: number, hasFailed = false): WordSchedule => ({
    ...practice([{ day: 0 }]),
    word: name,
    dueDay,
    mistakeCount,
    hasFailed,
  })
  const words = [
    word('old', 90, 9),
    word('few', 100, 1),
    word('many', 100, 4),
    word('failed', 98, 1, true),
    word('failed long ago', 96, 5, true),
  ]
  expect(sortDueWords(words).map(({ word }) => word)).toEqual(['failed', 'many', 'few', 'failed long ago', 'old'])
  // The list of the caller stays as it is.
  expect(words[0].word).toBe('old')
})

test('the days in a row go on until a day is left out', () => {
  expect(countStreak(new Set([10, 9, 8, 6]), 10)).toBe(3)
  // Nothing yet today.
  expect(countStreak(new Set([9, 8]), 10)).toBe(2)
  expect(countStreak(new Set([8, 7]), 10)).toBe(0)
  expect(countStreak(new Set(), 10)).toBe(0)
})

test('a word that comes to mind late comes back after the same time once more', () => {
  const dueAfterSlow = (...attempts: { day: number; hour?: number; isSlow?: boolean; wrongCount?: number }[]) => {
    let schedule: WordSchedule | undefined
    for (const { day, hour = 12, isSlow, wrongCount = 0 } of attempts) {
      const timeStamp = new Date(2026, 0, 1 + day, hour).getTime() / 1000
      schedule = addRecord(schedule, { word: 'cancel', dict: 'cet4', timeStamp, wrongCount }, 'de', undefined, isSlow)
    }
    return (schedule as WordSchedule).dueDay - toDay(FIRST_DAY)
  }
  const before = [{ day: 0 }, { day: 1 }, { day: 3 }]
  expect(dueAfterSlow(...before)).toBe(7)
  // 4 days again, and not 7.
  expect(dueAfterSlow(...before, { day: 7, isSlow: true })).toBe(11)
  expect(dueAfterSlow(...before, { day: 7, isSlow: true }, { day: 7, hour: 13 })).toBe(11)
  expect(dueAfterSlow(...before, { day: 7, isSlow: true }, { day: 11 })).toBe(18)
  expect(dueAfterSlow(...before, { day: 7, isSlow: true, wrongCount: 1 })).toBe(8)
  // Ahead of time, nothing changes.
  expect(dueAfterSlow(...before, { day: 5, isSlow: true })).toBe(7)
})
