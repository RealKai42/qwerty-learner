import { isTextSelectableAtom, phoneticConfigAtom } from '@/store'
import type { Word, WordWithIndex } from '@/typings'
import { useAtomValue } from 'jotai'

export type PhoneticProps = {
  word: WordWithIndex | Word
}

function Phonetic({ word }: PhoneticProps) {
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  // owe's American phonetic is the single letter "o". Empty values stay hidden.
  const usphone = word.usphone?.trim()
  const ukphone = word.ukphone?.trim()

  return (
    <div className={`text-center text-[15px] font-normal text-gray-500 dark:text-gray-400 ${isTextSelectable && 'select-text'}`}>
      {phoneticConfig.type === 'us' && usphone && <span>{`美 [${usphone}]`}</span>}
      {phoneticConfig.type === 'uk' && ukphone && <span>{`英 [${ukphone}]`}</span>}
    </div>
  )
}

export default Phonetic
