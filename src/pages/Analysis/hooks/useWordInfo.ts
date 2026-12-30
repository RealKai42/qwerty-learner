import { CUSTOM_URL, toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { Word } from '@/typings'
import type { WordSchedule } from '@/utils/review/schedule'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { findByName, getPlainWord, getTextLang, hasOwnWriting } from '@/utils/writtenWord'
import { useEffect, useState } from 'react'

/** Moving over many words must not download all of their dictionaries. */
const DELAY = 120

const dictionaries = new Map<string, Promise<Map<string, Word[]>>>()

/** The words of a dictionary by their names. In romaji, several words can have the same one. */
function loadWords(url: string) {
  let loaded = dictionaries.get(url)
  if (!loaded) {
    loaded = wordListFetcher(toLookupUrl(url)).then((words) => {
      const byName = new Map<string, Word[]>()
      words.forEach((word) => byName.set(word.name, [...(byName.get(word.name) ?? []), word]))
      return byName
    })
    // The user may correct a word of their own at any time.
    if (url.startsWith(CUSTOM_URL)) return loaded
    dictionaries.set(url, loaded)
    // The next word tries again.
    loaded.catch(() => dictionaries.delete(url))
  }
  return loaded
}

export type WordInfo = {
  translation: string
  /** How the word is written, when that is not how it is typed. */
  written?: string
  /** The language of `written`. */
  lang?: string
}

/** What a dictionary says about a word. A record only holds the name of its word. */
function getInfo(words: Map<string, Word[]>, dict: string, name: string): WordInfo | undefined {
  const found = findByName(words.get(name) ?? [], name)
  if (!found) return undefined
  const { language } = idDictionaryMap[dict]
  const written = getPlainWord({ name, notation: found.notation }, language)
  return { translation: found.trans.join('；'), ...(written !== name && { written, lang: getTextLang(language) }) }
}

/** The translation of a word and how it is written, once its dictionary is there. */
export function useWordInfo(word?: WordSchedule): WordInfo | undefined {
  const [state, setState] = useState<{ word: WordSchedule; info?: WordInfo }>()

  useEffect(() => {
    const url = word && idDictionaryMap[word.dict]?.url
    if (!url) return
    let isStale = false
    const timer = window.setTimeout(
      () => {
        loadWords(url)
          .then((words) => {
            if (!isStale) setState({ word, info: getInfo(words, word.dict, word.word) })
          })
          .catch(() => undefined)
      },
      dictionaries.has(url) ? 0 : DELAY,
    )
    return () => {
      isStale = true
      window.clearTimeout(timer)
    }
  }, [word])

  return state?.word === word ? state?.info : undefined
}

type NamedWord = { word: string; dict?: string }

/**
 * Tells how words that are on show at once are written. Only the dictionaries of languages with letters of their own are
 * loaded for it. Until then, and without them, the words are shown as they are typed.
 */
export function useWrittenWords(words: NamedWord[]): (word: NamedWord) => { text: string; lang?: string } {
  const dicts = Array.from(
    new Set(words.flatMap(({ dict }) => (dict && idDictionaryMap[dict] && hasOwnWriting(idDictionaryMap[dict].language) ? dict : []))),
  )
  const [loaded, setLoaded] = useState<ReadonlyMap<string, Map<string, Word[]>>>(new Map())
  const key = dicts.join('\n')
  useEffect(() => {
    let isStale = false
    dicts.forEach((dict) => {
      loadWords(idDictionaryMap[dict].url)
        .then((words) => {
          if (!isStale) setLoaded((old) => (old.get(dict) === words ? old : new Map(old).set(dict, words)))
        })
        .catch(() => undefined)
    })
    return () => {
      isStale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return ({ word, dict }) => {
    const words = dict ? loaded.get(dict) : undefined
    const info = dict && words ? getInfo(words, dict, word) : undefined
    return { text: info?.written ?? word, lang: info?.lang }
  }
}
