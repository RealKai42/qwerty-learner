import type { Sentence } from '@/pages/Sentence/useSentences'
import { loadSentences } from '@/pages/Sentence/useSentences'
import { useEffect, useState } from 'react'

/** Moving over many sentences must not download all of their dictionaries. */
const DELAY = 120

const books = new Map<string, Promise<Map<string, Sentence>>>()

function loadBook(dictId: string) {
  let loaded = books.get(dictId)
  if (!loaded) {
    loaded = loadSentences(dictId)
    books.set(dictId, loaded)
    // The next sentence tries again.
    loaded.catch(() => books.delete(dictId))
  }
  return loaded
}

type Key = { word: string; dict: string }

/** The sentence, once its dictionary is there. A record only holds the word that the sentence is for. */
export function useSentenceText(sentence?: Key): Pick<Sentence, 'en' | 'zh'> | undefined {
  const [state, setState] = useState<{ sentence: Key; text?: Sentence }>()

  useEffect(() => {
    if (!sentence) return
    let isStale = false
    const timer = window.setTimeout(
      () => {
        loadBook(sentence.dict)
          .then((book) => {
            if (!isStale) setState({ sentence, text: book.get(sentence.word) })
          })
          .catch(() => undefined)
      },
      books.has(sentence.dict) ? 0 : DELAY,
    )
    return () => {
      isStale = true
      window.clearTimeout(timer)
    }
  }, [sentence])

  return state?.sentence === sentence ? state?.text : undefined
}
