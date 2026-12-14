import type { Word } from '@/typings'
import { normalizeWordTrans } from '@/utils/word-trans'

type TranslationOverrides = Record<string, Record<string, string[]>>

let overridesPromise: Promise<TranslationOverrides> | null = null

function loadTranslationOverrides(): Promise<TranslationOverrides> {
  if (overridesPromise) return overridesPromise
  const URL_PREFIX: string = REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''
  overridesPromise = fetch(`${URL_PREFIX}/dicts/translation-overrides.json`)
    .then((response) => (response.ok ? (response.json() as Promise<TranslationOverrides>) : {}))
    .catch(() => ({}))
  return overridesPromise
}

function overrideKey(url: string): string {
  const path = url.split('?')[0].replace(/^.*\/dicts\//, '/dicts/')
  return path.startsWith('/') ? path : `/${path}`
}

export async function wordListFetcher(url: string): Promise<Word[]> {
  const URL_PREFIX: string = REACT_APP_DEPLOY_ENV === 'pages' ? '/qwerty-learner' : ''
  const [response, overrides] = await Promise.all([fetch(URL_PREFIX + url), loadTranslationOverrides()])
  const words: Word[] = await response.json()
  const translations = overrides[overrideKey(url)] ?? {}

  // 先归一化旧格式（trans 可能是字符串），再建立大小写无关的兜底索引。
  const byLower = new Map<string, string[]>()
  for (const word of words) {
    word.trans = normalizeWordTrans(word.trans)
    const key = word.name.trim().toLowerCase()
    if (word.trans.length > 0 && !byLower.has(key)) byLower.set(key, word.trans)
  }

  for (const word of words) {
    if (word.trans.length > 0) continue
    const key = word.name.trim().toLowerCase()
    const replacement = translations[key] ?? byLower.get(key)
    if (Array.isArray(replacement) && replacement.length > 0) word.trans = replacement
  }

  return words
}
