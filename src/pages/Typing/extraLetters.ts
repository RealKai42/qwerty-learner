import type { Word } from '@/typings'

/** Letters that come later belong to the next word, in milliseconds. */
const MAX_TIME = 500
/** Enough for an ending such as `ing`. Whoever types more has gone on to the next word. */
const MAX_COUNT = 3

let end: { word: Word; time: number; count: number } | undefined

/**
 * The time is that of the page, not of the last key: a busy page shows the next word long after that key went down, and what is typed
 * until then can not be meant for a word that nobody has seen.
 */
export const noteWordEnd = (word: Word) => {
  end = { word, time: performance.now(), count: 0 }
}

/**
 * Without the number of letters, a user can type on after the end of a word, such as the s of `cats` for `cat`. The next word
 * has not been read by then. A word that is typed several times in a row is known.
 * `time` is the time stamp of the key: a page that is busy handles it later than it went down.
 */
export const canBeExtraLetter = (word: Word, time: number) =>
  end !== undefined && end.word !== word && end.count < MAX_COUNT && time - end.time < MAX_TIME

/** For a letter that would be a mistake at the start of the word. */
export function takeExtraLetter(word: Word, time: number): boolean {
  if (!end || !canBeExtraLetter(word, time)) return false
  end.count += 1
  return true
}
