import type { TextLine } from './analyse'

/** New words in a section. Fewer than the first are not worth a section, more than the second are too many at once. */
const MIN_WORDS = 6
const MAX_WORDS = 16
/** English words in a section, which take about four minutes to read. */
const MAX_LENGTH = 450
/** So few new words at the end belong to the section before. */
const MIN_LAST_WORDS = 4

/**
 * Where the sections of a text begin: each has about a dozen new words and stays in one sitting. A paragraph is only
 * divided when it has too many of them by itself. `wordLines` has the sentence of each new word.
 */
export function splitSections(lines: TextLine[], wordLines: number[]): number[] {
  const newWords = lines.map(() => 0)
  wordLines.forEach((line) => (newWords[line] += 1))
  const lengths = lines.map(({ text, code }) => (code === undefined ? text.split(/\s+/).length : 0))

  const starts = [0]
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
        ? length > MAX_LENGTH || (wordCount >= MIN_WORDS && (wordCount + next.words > MAX_WORDS || length + next.length > MAX_LENGTH))
        : wordCount >= MIN_WORDS && wordCount + newWords[index] > MAX_WORDS + 2
      if (isFull) {
        starts.push(index)
        wordCount = 0
        length = 0
      }
    }
    wordCount += newWords[index]
    length += lengths[index]
  })
  if (starts.length > 1 && wordCount < MIN_LAST_WORDS) starts.pop()
  return starts
}
