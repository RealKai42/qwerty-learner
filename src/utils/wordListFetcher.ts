import type { Word, WordExamples } from '@/typings'

// Some dictionaries store trans as one string, or leave it out.
export function toTransList(trans: unknown): string[] {
  if (Array.isArray(trans)) return trans.filter((item) => typeof item === 'string')
  if (trans === null || trans === undefined || typeof trans === 'object') return []
  return [String(trans)]
}

async function fetchJson<T>(url: string): Promise<T> {
  const URL_PREFIX: string = REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''

  const response = await fetch(URL_PREFIX + url)
  if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status}`)
  return response.json()
}

export const examplesFetcher = (url: string) => fetchJson<WordExamples>(url)

export async function wordListFetcher(url: string): Promise<Word[]> {
  const words = await fetchJson<Word[]>(url)
  return words.map((word) => ({ ...word, trans: toTransList(word.trans) }))
}
