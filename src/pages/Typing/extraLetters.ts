import type { Word } from '@/typings'

/** Letters that come later belong to the next word, in milliseconds. */
const MAX_TIME = 500
/** Enough for an ending such as `ing`. Whoever types more has gone on to the next word. */
const MAX_COUNT = 3

let end: { word: Word; time: number; count: number } | undefined

/** `time` is when the last key went down, as in the time stamp of its event. A page that is busy handles the keys later than that. */
export const noteWordEnd = (word: Word, time: number) => {
  end = { word, time, count: 0 }
}

/**
 * Without the number of letters, a user can type on after the end of a word, such as the s of `cats` for `cat`. The next word
 * has not been read by then. A word that is typed several times in a row is known.
 */
export const canBeExtraLetter = (word: Word, time: number) =>
  end !== undefined && end.word !== word && end.count < MAX_COUNT && time - end.time < MAX_TIME

/** For a letter that would be a mistake at the start of the word. */
export function takeExtraLetter(word: Word, time: number): boolean {
  if (!end || !canBeExtraLetter(word, time)) return false
  end.count += 1
  return true
}
