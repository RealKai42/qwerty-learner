import type { Word } from '@/typings'

// Some dictionaries store trans as one string, or leave it out.
export function toTransList(trans: unknown): string[] {
  if (Array.isArray(trans)) return trans.filter((item) => typeof item === 'string')
  if (trans === null || trans === undefined || typeof trans === 'object') return []
  return [String(trans)]
}

export async function wordListFetcher(url: string): Promise<Word[]> {
  const URL_PREFIX: string = REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''

  const response = await fetch(URL_PREFIX + url)
  if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status}`)
  const words: Word[] = await response.json()
  return words.map((word) => ({ ...word, trans: toTransList(word.trans) }))
}
