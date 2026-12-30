import { useKnownWordToggle } from '../components/WordPanel/components/Word/KnownWord'
import { useSaveWordToggle } from '../components/WordPanel/components/Word/SaveWord'
import { allowSound } from './allowSound'
import { RowButton } from '@/components/phone/KeyRow'
import { activeDictationConfigAtom, canListenAtom, isListeningAtom } from '@/store'
import type { Word } from '@/typings'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

type WordButtonsProps = {
  word: Word
  isTyping: boolean
  onMarkedKnown: (word: Word) => void
  /** Before anything changes how the words are practiced. */
  beforeChange: () => void
}

/** What can be done with the words, above the keys. A phone has no tooltips, so each button says what it is in words. */
function WordButtons({ word, isTyping, onMarkedKnown, beforeChange }: WordButtonsProps) {
  const { t } = useTranslation()
  const [{ isOpen, isListening }, setIsDictation] = useAtom(activeDictationConfigAtom)
  // Listening hides the words too, and has a button of its own.
  const isDictation = isOpen && !isListening
  const setIsListening = useSetAtom(isListeningAtom)
  const canListen = useAtomValue(canListenAtom)
  const saved = useSaveWordToggle({ word, isTyping })
  const known = useKnownWordToggle({ word, isTyping, onMarked: onMarkedKnown })

  return (
    <>
      <RowButton
        isOn={isDictation}
        onClick={() => {
          beforeChange()
          setIsDictation(!isDictation)
        }}
      >
        {t('phone.row.dictation')}
      </RowButton>
      {canListen && (
        <RowButton
          isOn={isListening}
          onClick={() => {
            beforeChange()
            setIsListening(!isListening)
            // The word is read at once when the practice runs, also for who has only used a keyboard so far.
            allowSound()
          }}
        >
          {t('listening.name')}
        </RowButton>
      )}
      <RowButton isOn={saved.isSaved} label={`${t('phone.row.saved')} ${saved.label}`} onClick={saved.toggle}>
        {t('phone.row.saved')}
      </RowButton>
      <RowButton isOn={known.isKnown} label={`${t('phone.row.known')} ${known.label}`} onClick={known.toggle}>
        {t('phone.row.known')}
      </RowButton>
    </>
  )
}

export default memo(WordButtons)
