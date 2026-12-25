import type { Word } from '@/typings'

/** The words that the list has shown during a dictation, with the practice it happened in. */
const shownWords = new WeakMap<Word, number>()

/** A word that was looked up in the list is not typed from memory, like one that was shown with the key for it. */
export function markShown(words: Word[], practiceId: number) {
  words.forEach((word) => shownWords.set(word, practiceId))
}

/** Whether the word was looked up since it was typed the last time. */
export function takeShown(word: Word, practiceId: number): boolean {
  const isShown = shownWords.get(word) === practiceId
  shownWords.delete(word)
  return isShown
}
