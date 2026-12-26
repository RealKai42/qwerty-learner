import { getForms } from '@/resources/wordForms'
import type { Word } from '@/typings'
import { fetchJson } from '@/utils/wordListFetcher'

/** The word, the dictionary it is from, the meanings and the phonetics. See scripts/meanings.js. */
type Entry = [name: string, dict: string, trans: string[], usphone: string, ukphone: string]
export type Meaning = { word: Word; dict: string }

const letters = new Map<string, Promise<Record<string, Entry>>>()

/** All words with the same first letter are in one file. Without a connection, there are no meanings. */
async function loadLetter(letter: string): Promise<Record<string, Entry>> {
  if (!/^[a-z]$/.test(letter)) return {}
  const saved = letters.get(letter)
  if (saved) return saved
  const words = fetchJson<Record<string, Entry>>(`/meanings/${letter}.${MEANINGS_VERSION}.json`).catch(() => {
    letters.delete(letter)
    return {}
  })
  letters.set(letter, words)
  return words
}

/** The meaning of a word from an article. Names and rare words have none. */
export async function lookUp(text: string): Promise<Meaning | undefined> {
  for (const form of getForms(text.toLowerCase())) {
    const words = await loadLetter(form[0] ?? '')
    if (!Object.prototype.hasOwnProperty.call(words, form)) continue
    const [name, dict, trans, usphone, ukphone] = words[form]
    return { word: { name, trans, usphone, ukphone }, dict }
  }
}
