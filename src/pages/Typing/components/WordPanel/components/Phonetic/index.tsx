import { defaultFontSizeConfig } from '@/constants'
import { isTextSelectableAtom, phoneticConfigAtom } from '@/store'
import type { Word, WordWithIndex } from '@/typings'
import { toEnglishAccent } from '@/utils/englishAccent'
import { stripPhoneticMarks } from '@/utils/phonetic'
import { useAtomValue } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

export type PhoneticProps = {
  word: WordWithIndex | Word
  /** For words that may be on show while another language is practiced. */
  isEnglish?: boolean
  /** The size of the letters of the word. The phonetic grows with it, and stays readable below a small word. */
  wordSize?: number
}

const SIZE = 15

function Phonetic({ word, isEnglish = false, wordSize = 0 }: PhoneticProps) {
  const { t } = useTranslation()
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const type = isEnglish ? toEnglishAccent(phoneticConfig.type) : phoneticConfig.type
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  // owe's American phonetic is the single letter "o". Empty values stay hidden.
  const usphone = stripPhoneticMarks(word.usphone)
  const ukphone = stripPhoneticMarks(word.ukphone)

  const fontSize = Math.max(SIZE, Math.round((SIZE * wordSize) / defaultFontSizeConfig.foreignFont))

  return (
    <div className={`text-center font-normal text-muted-foreground ${isTextSelectable && 'select-text'}`} style={{ fontSize }}>
      {type === 'us' && usphone && <span>{`${t('phonetic.us')} [${usphone}]`}</span>}
      {type === 'uk' && ukphone && <span>{`${t('phonetic.uk')} [${ukphone}]`}</span>}
    </div>
  )
}

export default memo(Phonetic)
