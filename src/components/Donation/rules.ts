import type { Keepsake } from './keepsake'
import type { Reason } from './reasons'
import dayjs from 'dayjs'

/** All practice so far, including the chapter, the group of sentences or the article that was just finished. */
export type PracticeStats = {
  chapters: number
  words: number
  /** Typed sentences, also those of articles. One that comes twice in a group counts twice. */
  sentences: number
  /** Days with at least one finished word or sentence, not days since the first visit. */
  practiceDays: number
  /** Practice days in a row up to today. */
  streak: number
}

/** The chapter on the results page, or the group of sentences, or the article. */
export type ChapterResult = {
  /** The words are sentences. */
  isSentences?: boolean
  /** The id of the article that the sentences are from. */
  article?: string
  words: number
  practicedWords: number
  wrongWords: number
  accuracy: number
  wpm: number
  /** Set when every chapter of the dictionary has been finished. */
  finishedDictionary?: { id: string; name: string; chapters: number }
  /** The averages of the chapters before this one in the same dictionary. */
  recent?: { chapters: number; accuracy: number; wpm: number }
}

export type InviteScene = {
  type:
    | 'dictionary'
    | 'words'
    | 'days'
    | 'streak'
    | 'accuracy'
    | 'speed'
    | 'perfect'
    | 'chapters'
    | 'sentences'
    | 'sentenceDays'
    | 'perfectSentences'
    | 'sentenceSteps'
    | 'article'
  /** Remembers that this moment has been used. */
  key: string
  values: Record<string, string | number>
  /** A moment that takes a long time to reach. */
  isMajor: boolean
}

export type DonationHistory = {
  supports: { at: number; amount?: 6 | 12 | 36 | 50 | 66 | 'custom'; keepsake?: Keepsake }[]
  /** Scene key to the time it was shown. */
  shown: Record<string, number>
  lastShownAt?: number
  /** Invitations closed one after another without a donation. */
  dismissals: number
  /** Results left before the invitation appeared. */
  deferrals: number
  mutedUntil?: number
  /** The next invitation gives another reason. */
  lastReason?: Reason
}

export const EMPTY_HISTORY: DonationHistory = { supports: [], shown: {}, dismissals: 0, deferrals: 0 }

export const RULES = {
  wordMilestones: [500, 1000, 2000, 5000, 10000, 20000, 30000, 50000, 80000, 100000],
  sentenceMilestones: [200, 500, 1000, 2000, 5000, 10000, 20000, 50000],
  dayMilestones: [7, 14, 30, 60, 100, 200, 365, 500, 730, 1000],
  streakMilestones: [7, 14, 30, 60, 100, 200, 365],
  /** Without a better moment, every few chapters are a moment too. */
  chapterStep: 5,
  /** A group has 20 sentences to type, so this many are like a chapter. */
  sentencesPerChapter: 20,
  /** Days before a perfect chapter or clear progress counts again. */
  repeatableAfterDays: 30,
  /** Someone new needs time to find out if the site helps. */
  minChapters: 5,
  recentChaptersNeeded: 5,
  accuracyGain: 8,
  speedGain: 0.2,
  /** Days between two invitations, by the number of dismissals in a row. */
  intervals: [
    { dismissals: 6, days: 7 },
    { dismissals: 0, days: 3 },
  ],
  /** Dismissals before the invitation offers to stay away for a month. */
  offerMuteAfter: 3,
  muteDays: 30,
  /** No invitations after a donation. Later only milestones invite again. */
  quietDaysAfterSupport: 30,
  supporterIntervalDays: 7,
  /** Milliseconds for the results alone. Shorter for people who always go on at once. */
  delay: 2500,
  shortDelay: 1200,
}

/** Calendar days, so the evening before is one day ago. */
export const daysBetween = (from: number, to: number) => dayjs(to).startOf('day').diff(dayjs(from).startOf('day'), 'day')

const reached = (milestones: number[], value: number) => milestones.filter((milestone) => milestone <= value).at(-1)

/** Every moment the user is in, the strongest first. */
export function findScenes(stats: PracticeStats, chapter: ChapterResult): InviteScene[] {
  const scenes: InviteScene[] = []
  const { finishedDictionary: dictionary, recent } = chapter

  if (dictionary) {
    scenes.push({
      type: 'dictionary',
      key: `dictionary:${dictionary.id}`,
      values: { name: dictionary.name, chapters: dictionary.chapters },
      isMajor: true,
    })
  }

  // Each kind of practice celebrates its own numbers.
  const { isSentences } = chapter
  const sentences = isSentences && reached(RULES.sentenceMilestones, stats.sentences)
  if (sentences) {
    const values = { sentences: stats.sentences }
    scenes.push({ type: 'sentences', key: `sentences:${sentences}`, values, isMajor: sentences >= 5000 })
  }

  const words = !isSentences && reached(RULES.wordMilestones, stats.words)
  if (words)
    scenes.push({ type: 'words', key: `words:${words}`, values: { words: stats.words, days: stats.practiceDays }, isMajor: words >= 5000 })

  const streak = reached(RULES.streakMilestones, stats.streak)
  if (streak) scenes.push({ type: 'streak', key: `streak:${streak}`, values: { streak: stats.streak }, isMajor: streak >= 30 })

  const days = reached(RULES.dayMilestones, stats.practiceDays)
  if (days)
    scenes.push({
      type: isSentences ? 'sentenceDays' : 'days',
      key: `days:${days}`,
      values: { days: stats.practiceDays, words: stats.words, sentences: stats.sentences },
      isMajor: days >= 100,
    })

  if (recent && recent.chapters >= RULES.recentChaptersNeeded && chapter.practicedWords === chapter.words) {
    const gain = chapter.accuracy - Math.round(recent.accuracy)
    if (gain >= RULES.accuracyGain) {
      scenes.push({
        type: 'accuracy',
        key: 'accuracy',
        values: { gain, count: recent.chapters, before: Math.round(recent.accuracy), now: chapter.accuracy },
        isMajor: false,
      })
    }
    if (recent.wpm > 0 && chapter.wpm >= recent.wpm * (1 + RULES.speedGain)) {
      scenes.push({
        type: 'speed',
        key: 'speed',
        values: {
          gain: Math.round((chapter.wpm / recent.wpm - 1) * 100),
          count: recent.chapters,
          before: Math.round(recent.wpm),
          now: chapter.wpm,
        },
        isMajor: false,
      })
    }
  }

  if (chapter.article && chapter.practicedWords === chapter.words) {
    const key = `article:${chapter.article}`
    scenes.push({ type: 'article', key, values: { sentences: chapter.practicedWords }, isMajor: false })
  }

  if (chapter.words >= 10 && chapter.practicedWords === chapter.words && chapter.wrongWords === 0) {
    const type = isSentences ? 'perfectSentences' : 'perfect'
    scenes.push({ type, key: 'perfect', values: { words: chapter.words }, isMajor: false })
  }

  if (isSentences) {
    const step = RULES.chapterStep * RULES.sentencesPerChapter
    const steps = Math.floor(stats.sentences / step) * step
    if (steps > 0) {
      scenes.push({ type: 'sentenceSteps', key: `sentenceSteps:${steps}`, values: { sentences: stats.sentences }, isMajor: false })
    }
    return scenes
  }

  const chapters = Math.floor(stats.chapters / RULES.chapterStep) * RULES.chapterStep
  if (chapters > 0) scenes.push({ type: 'chapters', key: `chapters:${chapters}`, values: { chapters: stats.chapters }, isMajor: false })

  return scenes
}

export type InviteDecision =
  | { scene: InviteScene }
  | { reason: 'new' | 'skipped' | 'muted' | 'supported' | 'interval' | 'noScene'; days?: number }

/** Decides if the results lead to an invitation, and to which one. */
export function chooseInvite(stats: PracticeStats, chapter: ChapterResult, history: DonationHistory, now: number): InviteDecision {
  // Someone who skipped most of the chapter has nothing to celebrate.
  if (chapter.practicedWords * 2 < chapter.words) return { reason: 'skipped' }
  if (stats.chapters + Math.floor(stats.sentences / RULES.sentencesPerChapter) < RULES.minChapters) return { reason: 'new' }
  if (history.mutedUntil && now < history.mutedUntil) return { reason: 'muted', days: Math.max(daysBetween(now, history.mutedUntil), 1) }

  const lastSupport = history.supports.at(-1)
  if (lastSupport) {
    const quietDays = RULES.quietDaysAfterSupport - daysBetween(lastSupport.at, now)
    if (quietDays > 0) return { reason: 'supported', days: quietDays }
  }

  if (history.lastShownAt) {
    const interval = lastSupport
      ? RULES.supporterIntervalDays
      : RULES.intervals.find(({ dismissals }) => history.dismissals >= dismissals)?.days ?? 3
    const daysLeft = interval - daysBetween(history.lastShownAt, now)
    if (daysLeft > 0) return { reason: 'interval', days: daysLeft }
  }

  const scene = findScenes(stats, chapter).find(({ type, key }) => {
    const isRepeatable = type === 'accuracy' || type === 'speed' || type === 'perfect' || type === 'perfectSentences'
    if (lastSupport && (isRepeatable || type === 'chapters' || type === 'sentenceSteps' || type === 'article')) return false
    const shownAt = history.shown[key]
    return shownAt === undefined || (isRepeatable && daysBetween(shownAt, now) >= RULES.repeatableAfterDays)
  })
  return scene ? { scene } : { reason: 'noScene' }
}
