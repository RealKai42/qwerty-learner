import { lookupGlobalTrans } from './global-dictionary'
import { normalizeWordTrans } from '@/utils/word-trans'

export type TranslationSource = 'local' | 'free-dictionary' | 'mymemory' | 'browser'

export type TranslationSense = {
  partOfSpeech?: string
  definitions: string[]
  examples?: string[]
  synonyms?: string[]
}

export type TranslationResult = {
  source: TranslationSource
  term: string
  translation?: string
  phonetic?: string
  senses: TranslationSense[]
}

export const TRANSLATION_SOURCE_LABELS: Record<TranslationSource, string> = {
  local: '本地词典',
  'free-dictionary': 'Free Dictionary',
  mymemory: 'MyMemory',
  browser: '浏览器翻译',
}

const localDictionaryCache = new Map<string, Promise<Map<string, TranslationResult>>>()
const resultCache = new Map<string, TranslationResult>()

function normalized(term: string): string {
  return term.trim().toLowerCase()
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`请求失败（${response.status}）`)
  return (await response.json()) as T
}

async function loadLocalDictionary(urls: string[]): Promise<Map<string, TranslationResult>> {
  const cacheKey = urls.join('|')
  const cached = localDictionaryCache.get(cacheKey)
  if (cached) return cached

  const promise = (async () => {
    const map = new Map<string, TranslationResult>()
    for (const url of urls) {
      try {
        const rows = await fetchJson<Array<{ name?: string; trans?: string[] | string; usphone?: string; ukphone?: string }>>(url)
        if (!Array.isArray(rows)) continue
        for (const row of rows) {
          const name = typeof row.name === 'string' ? normalized(row.name) : ''
          if (!name || map.has(name)) continue
          const definitions = normalizeWordTrans(row.trans)
          if (definitions.length === 0) continue
          map.set(name, {
            source: 'local',
            term: row.name ?? name,
            phonetic: row.usphone || row.ukphone || undefined,
            senses: [{ definitions }],
          })
        }
      } catch {
        // 单个本地词典失败不影响其他词典
      }
    }
    return map
  })()

  localDictionaryCache.set(cacheKey, promise)
  return promise
}

async function lookupFreeDictionary(term: string, signal?: AbortSignal): Promise<TranslationResult> {
  const data = await fetchJson<
    Array<{
      word?: string
      phonetic?: string
      meanings?: Array<{
        partOfSpeech?: string
        definitions?: Array<{ definition?: string; example?: string }>
        synonyms?: string[]
      }>
    }>
  >(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(term)}`, signal)

  const first = Array.isArray(data) ? data[0] : undefined
  const senses = (first?.meanings ?? [])
    .map((meaning) => ({
      partOfSpeech: meaning.partOfSpeech,
      definitions: (meaning.definitions ?? []).map((item) => item.definition ?? '').filter(Boolean),
      examples: (meaning.definitions ?? []).map((item) => item.example ?? '').filter(Boolean),
      synonyms: meaning.synonyms,
    }))
    .filter((sense) => sense.definitions.length > 0)

  return {
    source: 'free-dictionary',
    term: first?.word ?? term,
    phonetic: first?.phonetic,
    senses,
  }
}

async function lookupMyMemory(term: string, signal?: AbortSignal): Promise<TranslationResult> {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(term)}&langpair=en|zh-CN`
  const data = await fetchJson<{ responseData?: { translatedText?: string }; responseStatus?: number }>(url, signal)
  const translated = data.responseData?.translatedText?.trim()
  if (!translated) throw new Error('MyMemory 没有返回翻译')
  return {
    source: 'mymemory',
    term,
    translation: translated,
    senses: [],
  }
}

type BrowserTranslator = {
  translate: (text: string) => Promise<string>
}

const browserTranslatorCache = new Map<string, Promise<BrowserTranslator>>()

async function lookupBrowser(term: string): Promise<TranslationResult> {
  const Translator = (
    globalThis as unknown as {
      Translator?: {
        availability: (options: { sourceLanguage: string; targetLanguage: string }) => Promise<string>
        create: (options: { sourceLanguage: string; targetLanguage: string }) => Promise<BrowserTranslator>
      }
    }
  ).Translator

  if (!Translator) throw new Error('当前浏览器不支持本地翻译')

  const cacheKey = 'en:zh'
  let translatorPromise = browserTranslatorCache.get(cacheKey)
  if (!translatorPromise) {
    translatorPromise = (async () => {
      const availability = await Translator.availability({ sourceLanguage: 'en', targetLanguage: 'zh' })
      if (availability === 'unavailable') throw new Error('当前设备没有可用的本地翻译模型')
      return Translator.create({ sourceLanguage: 'en', targetLanguage: 'zh' })
    })()
    browserTranslatorCache.set(cacheKey, translatorPromise)
  }

  const translator = await translatorPromise
  const translated = (await translator.translate(term)).trim()
  if (!translated) throw new Error('浏览器翻译没有返回结果')
  return {
    source: 'browser',
    term,
    translation: translated,
    senses: [],
  }
}

export async function lookupTranslation(
  term: string,
  source: TranslationSource,
  options: { dictionaryUrl?: string; signal?: AbortSignal } = {},
): Promise<TranslationResult> {
  const cleanTerm = term.trim()
  if (!cleanTerm) throw new Error('没有可翻译的内容')
  const cacheKey = `${source}:${normalized(cleanTerm)}:${options.dictionaryUrl ?? ''}`
  const cached = resultCache.get(cacheKey)
  if (cached) return cached

  let result: TranslationResult
  switch (source) {
    case 'local': {
      const urls = [options.dictionaryUrl, '/dicts/common5000.json'].filter((url): url is string => Boolean(url))
      const map = await loadLocalDictionary(urls)
      result = map.get(normalized(cleanTerm)) ?? { source: 'local', term: cleanTerm, senses: [] }
      if (result.senses.length === 0) {
        const definitions = await lookupGlobalTrans(cleanTerm)
        if (definitions.length > 0) {
          result = { source: 'local', term: cleanTerm, senses: [{ definitions }] }
        }
      }
      break
    }
    case 'free-dictionary':
      result = await lookupFreeDictionary(cleanTerm, options.signal)
      break
    case 'mymemory':
      result = await lookupMyMemory(cleanTerm, options.signal)
      break
    case 'browser':
      result = await lookupBrowser(cleanTerm)
      break
  }

  resultCache.set(cacheKey, result)
  return result
}
