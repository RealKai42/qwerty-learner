import { isTextSelectableAtom, phoneticConfigAtom } from '@/store'
import type { Word, WordWithIndex } from '@/typings'
import { stripPhoneticMarks } from '@/utils/phonetic'
import { useAtomValue } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

export type PhoneticProps = {
  word: WordWithIndex | Word
}

function Phonetic({ word }: PhoneticProps) {
  const { t } = useTranslation()
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  // owe's American phonetic is the single letter "o". Empty values stay hidden.
  const usphone = stripPhoneticMarks(word.usphone)
  const ukphone = stripPhoneticMarks(word.ukphone)

  return (
    <div className={`text-center text-[15px] font-normal text-gray-500 dark:text-gray-400 ${isTextSelectable && 'select-text'}`}>
      {phoneticConfig.type === 'us' && usphone && <span>{`${t('phonetic.us')} [${usphone}]`}</span>}
      {phoneticConfig.type === 'uk' && ukphone && <span>{`${t('phonetic.uk')} [${ukphone}]`}</span>}
    </div>
  )
}

export default memo(Phonetic)
