import { idDictionaryMap } from '@/resources/dictionary'
import { LANG_PRON_MAP } from '@/resources/soundResource'
import { currentDictInfoAtom, pronunciationConfigAtom } from '@/store'
import type { LanguageType, PronunciationType } from '@/typings'
import { useAtomValue } from 'jotai'

/** Where a word comes from. Without it, the word belongs to the dictionary in practice. */
export type WordSource = {
  language?: LanguageType
  /** The id of its dictionary. The words of the word book and the error book come from several ones. */
  dict?: string
}

/** The dictionary that a word brings along. The words in a dictionary do not say which one it is. */
export const getOwnDict = (word: object | undefined) => (word as { dict?: string } | undefined)?.dict

/** How a word is read. The setting is the one of the dictionary in practice, and the word may be of another one. */
export function useWordAccent({ language, dict }: WordSource = {}): PronunciationType {
  const { type } = useAtomValue(pronunciationConfigAtom)
  const current = useAtomValue(currentDictInfoAtom)
  const wordLanguage = language ?? current.language
  const own = dict === undefined ? undefined : idDictionaryMap[dict]
  const { accent, defaultPronIndex } = own ?? (current.language === wordLanguage ? current : ({} as Partial<typeof current>))
  if (accent) return accent

  const { pronunciation, defaultPronIndex: defaultIndex } = LANG_PRON_MAP[wordLanguage]
  if (pronunciation.some(({ pron }) => pron === type)) return type
  return pronunciation[defaultPronIndex || defaultIndex].pron
}
