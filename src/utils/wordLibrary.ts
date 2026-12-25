import { getForms } from '@/pages/Articles/meanings'
import type { Word } from '@/typings'
import { fetchJson } from '@/utils/wordListFetcher'

/** The word as it is written, the meanings and the phonetics. See scripts/wordLibrary.js. */
type Entry = [name: string, trans: string[], usphone: string, ukphone: string]
export type LibraryWord = {
  word: Word
  /** The word that the meanings belong to, when they are not of this very form: "study" for "studies". */
  from?: string
}

const letters = new Map<string, Promise<Record<string, Entry>>>()

/** All words with the same first letter are in one file. Without a connection, there are no meanings. */
async function loadLetter(letter: string): Promise<Record<string, Entry>> {
  if (!/^[a-z]$/.test(letter)) return {}
  const saved = letters.get(letter)
  if (saved) return saved
  const words = fetchJson<Record<string, Entry>>(`/word-library/${letter}.${WORD_LIBRARY_VERSION}.json`).catch(() => {
    letters.delete(letter)
    return {}
  })
  letters.set(letter, words)
  return words
}

const toKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * What the site knows about a word or a phrase that the user has written, or `undefined`. A form such as "studies"
 * gets the meanings of "study" when it has none of its own.
 */
export async function lookUpWord(text: string): Promise<LibraryWord | undefined> {
  const key = toKey(text)
  // Only a single word has forms. "looks forward to" is not looked up as "look forward to".
  const forms = key.includes(' ') ? [key] : getForms(key)
  for (const form of forms) {
    const words = await loadLetter(form[0] ?? '')
    if (!Object.prototype.hasOwnProperty.call(words, form)) continue
    const [name, trans, usphone, ukphone] = words[form]
    return { word: { name, trans, usphone, ukphone }, ...(form === key ? {} : { from: name }) }
  }
}
