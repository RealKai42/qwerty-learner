import { countWords } from './cleanText'

/** It takes about three to five minutes to type a part. */
const PART_WORDS = 110
const PART_LINES = 12
/** A shorter article stays in one piece. */
const MIN_WORDS = 200

/**
 * Where the parts of a long article begin, at the end of a paragraph if possible. They are only for the eyes: nothing
 * is saved by the number of a part, so the rules can change.
 */
export function splitParts(lines: { text: string; paragraph: number }[]): number[] {
  const starts = [0]
  if (countWords(lines) <= MIN_WORDS) return starts
  let words = 0
  lines.forEach((line, index) => {
    words += countWords([line])
    const next = lines[index + 1]
    if (!next) return
    const isFull = words >= PART_WORDS || index + 1 - starts[starts.length - 1] >= PART_LINES
    const isEnough = next.paragraph !== line.paragraph && words >= PART_WORDS * 0.65
    if (!isFull && !isEnough) return
    starts.push(index + 1)
    words = 0
  })
  // One or two sentences at the end belong to the part before.
  if (starts.length > 1 && words < PART_WORDS * 0.25) starts.pop()
  return starts
}

export const findPart = (starts: number[], index: number) => {
  const next = starts.findIndex((start) => start > index)
  return (next < 0 ? starts.length : next) - 1
}
