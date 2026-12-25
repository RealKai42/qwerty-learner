import type { LetterMistakes } from './record'

/**
 * The keys of one word of a sentence, in the form of the word records, for the statistics of keys and fingers.
 * Records from before 2026-12 have none.
 */
export type WordKeys = {
  /** The characters that were typed, so without the punctuation that the user left out. */
  word: string
  /** The time before each character after the first one, in milliseconds. */
  timing: number[]
  /** The wrong keys, by the place of the right one in `word`. */
  mistakes?: LetterMistakes
  /** The word was not in view. A mistake there is not a slip of the finger, and a pause is time to remember. */
  isHidden?: true
}

const isCount = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0

const isWordKeys = (value: Partial<WordKeys> | null) =>
  typeof value === 'object' &&
  value !== null &&
  typeof value.word === 'string' &&
  Array.isArray(value.timing) &&
  value.timing.every(isCount) &&
  (value.mistakes === undefined ||
    (typeof value.mistakes === 'object' &&
      value.mistakes !== null &&
      Object.values(value.mistakes).every((keys) => Array.isArray(keys) && keys.every((key) => typeof key === 'string'))))

/** The keys are an extra. Without them, or with broken ones from a file, the record itself is as good as before. */
export function withValidKeys<T extends { keys?: unknown }>(record: T): T {
  if (record.keys === undefined || (Array.isArray(record.keys) && record.keys.every(isWordKeys))) return record
  const rest = { ...record }
  delete rest.keys
  return rest
}

/** The copy in the storage is for the result. The keys would fill it much sooner. */
export function withoutKeys<T extends { keys?: unknown }>(record: T): T {
  const rest = { ...record }
  delete rest.keys
  return rest
}
