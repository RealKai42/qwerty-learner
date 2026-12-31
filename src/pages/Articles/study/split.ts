import type { TextLine } from './analyse'

/** New words in a section. Fewer than the first are not worth a section, more than the second are too many at once. */
const MIN_WORDS = 6
const MAX_WORDS = 16
/** English words in a section, which take about five minutes to type. */
const LENGTH = 150
/** A section can end a bit earlier or later, so that it ends with a paragraph. */
const MIN_LENGTH = 100
const MAX_LENGTH = 200
/** A shorter text stays in one piece, unless it has too many new words. */
const SHORT_TEXT = 250
/** So little at the end belongs to the section before. */
const MIN_LAST_LENGTH = 40

/**
 * Where the sections of a text begin: each stays in one sitting, and does not have too many new words. A paragraph is only
 * divided when it is too long by itself. `wordLines` has the sentence of each new word.
 */
export function splitSections(lines: TextLine[], wordLines: number[]): number[] {
  const newWords = lines.map(() => 0)
  wordLines.forEach((line) => (newWords[line] += 1))
  const lengths = lines.map(({ text, code }) => (code === undefined ? text.split(/\s+/).length : 0))

  const starts = [0]
  if (wordLines.length <= MAX_WORDS && lengths.reduce((total, length) => total + length, 0) <= SHORT_TEXT) return starts
  let wordCount = 0
  let length = 0
  // Of the paragraph that a sentence begins, or of what is left of it.
  const rest = lines.map(() => ({ words: 0, length: 0 }))
  for (let index = lines.length - 1; index >= 0; index--) {
    const next = lines[index + 1]?.paragraph === lines[index].paragraph ? rest[index + 1] : { words: 0, length: 0 }
    rest[index] = { words: next.words + newWords[index], length: next.length + lengths[index] }
  }
  lines.forEach((line, index) => {
    if (index > 0) {
      const isNewParagraph = line.paragraph !== lines[index - 1].paragraph
      const next = rest[index]
      const isFull = isNewParagraph
        ? length >= LENGTH ||
          (length >= MIN_LENGTH && length + next.length > MAX_LENGTH) ||
          (wordCount >= MIN_WORDS && wordCount + next.words > MAX_WORDS)
        : length >= MAX_LENGTH || (wordCount >= MIN_WORDS && wordCount + newWords[index] > MAX_WORDS + 2)
      if (isFull) {
        starts.push(index)
        wordCount = 0
        length = 0
      }
    }
    wordCount += newWords[index]
    length += lengths[index]
  })
  if (starts.length > 1 && length < MIN_LAST_LENGTH && wordCount < MIN_WORDS) starts.pop()
  return starts
}
