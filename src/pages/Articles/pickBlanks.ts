import type { Blank } from '../Sentence/SentenceTyper'
import { findCore } from '../Sentence/SentenceTyper'
import { findTargets } from '../Sentence/findTargets'

/** A sentence with more words has two of them hidden. */
const LONG_SENTENCE = 12

/**
 * What to hide in a sentence: the words that the user had trouble with, and long ones, but no names.
 * In the text of a chapter, they are the words and phrases of the chapter instead of the long ones. A text that has moved to another
 * chapter has none, and is as any other article. `isFull`: most words of the text are words of the chapters.
 */
export function pickBlanks(text: string, missed: string[], chapterWords?: string[], isFull = false): Blank[] {
  const parts = text.split(/\s+/).filter(Boolean)
  const words = parts.map((word) => word.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''))
  const count = words.length > LONG_SENTENCE ? 2 : 1
  // German nouns have a capital, as English names do, and a Korean word has few letters.
  const isLong = isFull ? /^(?:[\p{L}'-]{4,}|[\uac00-\ud7a3]{3})$/u : /^[a-z][a-z'-]{3,}$/
  if (chapterWords?.length) {
    const targets = findTargets(
      parts.map((part) => ({ characters: Array.from(part), ...findCore(Array.from(part)) })),
      chapterWords,
    )
    const found = words.flatMap((word, index) => (targets.has(index) || missed.includes(word.toLowerCase()) ? [index] : []))
    // By their places: the "the" of "play the guitar" is hidden, and any other one stays.
    if (!isFull) return found
    const nameOf = (index: number) => words[index].toLowerCase()
    const names = found
      .map(nameOf)
      .sort((a, b) => Number(missed.includes(b)) - Number(missed.includes(a)) || b.length - a.length)
      .slice(0, count)
    return found.filter((index) => names.includes(nameOf(index)))
  }
  const known = words.filter((word) => missed.includes(word.toLowerCase()))
  const long = words
    .filter((word) => isLong.test(word) && !missed.includes(word))
    .sort((a, b) => b.length - a.length)
    .slice(0, Math.max(0, count - known.length))
  return [...known, ...long].map((word) => word.toLowerCase())
}
