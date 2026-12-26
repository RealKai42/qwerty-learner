import { CUSTOM_URL, toLookupUrl } from '@/resources/customDictionaryIndex'
import { idDictionaryMap } from '@/resources/dictionary'
import type { WordSchedule } from '@/utils/review/schedule'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { useEffect, useState } from 'react'

/** Moving over many words must not download all of their dictionaries. */
const DELAY = 120

const translations = new Map<string, Promise<Map<string, string>>>()

function loadTranslations(url: string) {
  let loaded = translations.get(url)
  if (!loaded) {
    // Of two words with the same name the first one counts. The second one may be a word that the user has taken out.
    loaded = wordListFetcher(toLookupUrl(url)).then(
      (words) => new Map([...words].reverse().map(({ name, trans }) => [name, trans.join('；')])),
    )
    // The user may correct a word of their own at any time.
    if (url.startsWith(CUSTOM_URL)) return loaded
    translations.set(url, loaded)
    // The next word tries again.
    loaded.catch(() => translations.delete(url))
  }
  return loaded
}

/** The translation, once its dictionary is there. A record only holds the name of its word. */
export function useWordTranslation(word?: WordSchedule): string | undefined {
  const [state, setState] = useState<{ word: WordSchedule; text?: string }>()

  useEffect(() => {
    const url = word && idDictionaryMap[word.dict]?.url
    if (!url) return
    let isStale = false
    const timer = window.setTimeout(
      () => {
        loadTranslations(url)
          .then((words) => {
            if (!isStale) setState({ word, text: words.get(word.word) })
          })
          .catch(() => undefined)
      },
      translations.has(url) ? 0 : DELAY,
    )
    return () => {
      isStale = true
      window.clearTimeout(timer)
    }
  }, [word])

  return state?.word === word ? state?.text : undefined
}
