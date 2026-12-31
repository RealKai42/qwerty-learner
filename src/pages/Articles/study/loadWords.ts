import type { IndexFile } from './wordIndex'
import { WordIndex } from './wordIndex'
import { fetchJson } from '@/utils/wordListFetcher'

/** See scripts/studyWords.js, which writes it. */
type MeaningFile = Record<string, [name: string | 0, trans: string, usphone: string, ukphone: string | 0, tech?: string]>

let index: Promise<WordIndex> | undefined

/** Fails without a connection. */
export function loadWordIndex(): Promise<WordIndex> {
  index ??= fetchJson<IndexFile>(`/study-words/index.${STUDY_WORDS_VERSION}.json`).then(
    (file) => new WordIndex(file),
    (error) => {
      index = undefined
      throw error
    },
  )
  return index
}

const parts = new Map<string, Promise<MeaningFile>>()
const loaded = new Map<string, MeaningFile>()

function loadPart(part: string): Promise<MeaningFile> {
  const old = parts.get(part)
  if (old) return old
  const file = fetchJson<MeaningFile>(`/study-words/${part}.${STUDY_WORDS_VERSION}.json`)
  parts.set(part, file)
  file.then(
    (words) => loaded.set(part, words),
    () => parts.delete(part),
  )
  return file
}

/** Gets the files with the meanings of these words. */
export async function loadMeanings(index: WordIndex, keys: string[]): Promise<void> {
  const needed = new Set(keys.flatMap((key) => index.getPart(key) ?? []))
  await Promise.all(Array.from(needed, loadPart))
}

export type Meaning = { name: string; rows: string[]; usphone: string; ukphone: string }

/** Nothing for a word that no dictionary has, or whose file is not here yet. */
export function getMeaning(index: WordIndex, key: string, isTech: boolean): Meaning | undefined {
  const part = index.getPart(key)
  const words = part === undefined ? undefined : loaded.get(part)
  if (!words || !Object.prototype.hasOwnProperty.call(words, key)) return undefined
  const [name, trans, usphone, ukphone, tech] = words[key]
  return { name: name || key, rows: ((isTech && tech) || trans).split('\n'), usphone, ukphone: ukphone || usphone }
}
