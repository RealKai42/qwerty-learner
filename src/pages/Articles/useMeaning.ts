import { useTextLanguage } from '../Sentence/textLanguage'
import type { Meaning } from './meanings'
import { lookUp } from './meanings'
import { useEffect, useState } from 'react'

/**
 * The meaning of a word from a text, with the usual form of the word in front when the text has another one. The meanings to look up
 * are of English words, and the German "die" is not one. A text in another language brings its own.
 */
export function useMeaning(word: string, known?: Meaning): { meaning: Meaning; text: string } | undefined {
  const [found, setFound] = useState<Meaning>()
  const canLookUp = useTextLanguage() === 'en' && !known
  useEffect(() => {
    if (!canLookUp) return
    let isCurrent = true
    lookUp(word).then((found) => isCurrent && setFound(found))
    return () => {
      isCurrent = false
    }
  }, [word, canLookUp])

  const meaning = known ?? found
  if (!meaning) return undefined
  const { name, trans } = meaning.word
  const prefix = name.toLowerCase() !== word.toLowerCase() ? `${name}：` : ''
  return { meaning, text: `${prefix}${trans.join('；')}` }
}
