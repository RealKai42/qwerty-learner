import { normalizeWordTrans } from '@/utils/word-trans'

type GlobalDictionary = Record<string, string[]>

let dictionaryPromise: Promise<GlobalDictionary> | null = null

function loadGlobalDictionary(): Promise<GlobalDictionary> {
  if (dictionaryPromise) return dictionaryPromise
  const base = import.meta.env.BASE_URL
  dictionaryPromise = fetch(`${base}dicts/global-dictionary.json`)
    .then((response) => (response.ok ? (response.json() as Promise<GlobalDictionary>) : {}))
    .catch(() => ({}))
  return dictionaryPromise
}

/** 从全部原版词典合并出的中文词典中查词；未命中返回空数组。 */
export async function lookupGlobalTrans(term: string): Promise<string[]> {
  const key = term.trim().toLowerCase()
  if (!key) return []
  const dictionary = await loadGlobalDictionary()
  return normalizeWordTrans(dictionary[key])
}
