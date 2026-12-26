import type { Meaning } from './meanings'
import { lookUp } from './meanings'
import { useEffect, useState } from 'react'

/** The meaning of a word from a text, with the usual form of the word in front when the text has another one. */
export function useMeaning(word: string, known?: Meaning): { meaning: Meaning; text: string } | undefined {
  const [found, setFound] = useState<Meaning>()
  const isKnown = !!known
  useEffect(() => {
    if (isKnown) return
    let isCurrent = true
    lookUp(word).then((found) => isCurrent && setFound(found))
    return () => {
      isCurrent = false
    }
  }, [word, isKnown])

  const meaning = known ?? found
  if (!meaning) return undefined
  const { name, trans } = meaning.word
  const prefix = name.toLowerCase() !== word.toLowerCase() ? `${name}：` : ''
  return { meaning, text: `${prefix}${trans.join('；')}` }
}
