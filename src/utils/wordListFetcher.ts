import { CUSTOM_URL, parseCustomUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Word, WordExamples } from '@/typings'

/**
 * A full-width mark such as ， or ； has its own blank half. Many dictionaries put a space after it as well, and the gap
 * shows: 「取消， 撤销； 删去」. The space after "vt." or between English words stays.
 */
export function tidyMeaning(meaning: string): string {
  return meaning.replace(/\s*([，；。、：？！])\s*/g, '$1')
}

// Some dictionaries store trans as one string, or leave it out.
export function toTransList(trans: unknown): string[] {
  if (Array.isArray(trans)) return trans.filter((item): item is string => typeof item === 'string').map(tidyMeaning)
  if (trans === null || trans === undefined || typeof trans === 'object') return []
  return [tidyMeaning(String(trans))]
}

export async function fetchJson<T>(url: string): Promise<T> {
  const URL_PREFIX: string = REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''

  const response = await fetch(URL_PREFIX + url)
  if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status}`)
  return response.json()
}

/** The example sentences of a dictionary. The build makes these files, see examples/README.md. */
export function getExampleUrl(dictId: string): string | undefined {
  const dictionary = idDictionaryMap[dictId]
  const supportsExamples =
    dictionary?.language === 'en' || dictionary?.language === 'romaji' || dictionary?.language === 'ja' || dictionary?.id === 'coder'
  // The dictionaries of the user are not in the build.
  if (!supportsExamples || dictionary.url.startsWith(CUSTOM_URL) || EXAMPLES.without.includes(dictId)) return undefined
  return `/examples/${encodeURIComponent(dictId)}.${EXAMPLES.version}.json`
}

export const examplesFetcher = (url: string) => fetchJson<WordExamples>(url)

export async function wordListFetcher(url: string): Promise<Word[]> {
  // The words of a dictionary of the user are in this browser.
  if (url.startsWith(CUSTOM_URL)) {
    const { dictId, isAll } = parseCustomUrl(url)
    return (await import('./db/custom-dicts')).readCustomWords(dictId, isAll)
  }
  const words = await fetchJson<Word[]>(url)
  return words.map((word) => ({ ...word, trans: toTransList(word.trans) }))
}
