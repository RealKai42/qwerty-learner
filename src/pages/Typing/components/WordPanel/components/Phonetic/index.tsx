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
}

function Phonetic({ word, isEnglish = false }: PhoneticProps) {
  const { t } = useTranslation()
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const type = isEnglish ? toEnglishAccent(phoneticConfig.type) : phoneticConfig.type
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  // owe's American phonetic is the single letter "o". Empty values stay hidden.
  const usphone = stripPhoneticMarks(word.usphone)
  const ukphone = stripPhoneticMarks(word.ukphone)

  return (
    <div className={`text-center text-[15px] font-normal text-muted-foreground ${isTextSelectable && 'select-text'}`}>
      {type === 'us' && usphone && <span>{`${t('phonetic.us')} [${usphone}]`}</span>}
      {type === 'uk' && ukphone && <span>{`${t('phonetic.uk')} [${ukphone}]`}</span>}
    </div>
  )
}

export default memo(Phonetic)
