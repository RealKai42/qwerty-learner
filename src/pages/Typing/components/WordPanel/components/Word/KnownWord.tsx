import Tooltip from '@/components/Tooltip'
import { useWordSource } from '@/components/WordBookButton'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom } from '@/store'
import { showNotice } from '@/store/noticeAtom'
import type { Word } from '@/typings'
import { addKnownWord, removeKnownWord, useIsKnownWord } from '@/utils/db/known-words'
import { withHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { memo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/circle-check'
import IconCheckFilled from '~icons/tabler/circle-check-filled'

type KnownWordProps = {
  word: Word
  isTyping: boolean
  /** The word is saved as known, and the practice can go on to the next one. */
  onMarked: (word: Word) => void
}

/** Marks the word being typed as known, so that later chapters skip it, and takes the mark back. */
export function useKnownWordToggle({ word, isTyping, onMarked }: KnownWordProps) {
  const { t } = useTranslation()
  const source = useWordSource(word)
  const isKnown = useIsKnownWord(word, source.language)
  const isSavingRef = useRef(false)

  const toggle = async () => {
    if (isSavingRef.current) return
    isSavingRef.current = true
    try {
      if (isKnown) {
        await removeKnownWord(word, source.language)
      } else {
        await addKnownWord(word, source)
        onMarked(word)
      }
    } catch (error) {
      console.error('更新熟词时出错：', error)
      showNotice(t('wordBook.saveFailed'))
    } finally {
      isSavingRef.current = false
    }
  }

  useActionHotkey('toggleKnown', (event) => {
    // The word is blurred while the practice is paused, so the change would go unseen.
    if (isTyping && !event.repeat) toggle()
  })

  return { isKnown, toggle, label: t(isKnown ? 'knownWords.remove' : 'knownWords.add') }
}

/** The mark as a button beside the word. The shortcut works as well. */
function KnownWord(props: KnownWordProps) {
  const { t } = useTranslation()
  const { isKnown, toggle, label } = useKnownWordToggle(props)
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleKnown

  return (
    <Tooltip content={withHotkey(isKnown ? label : t('knownWords.addHint'), hotkey)}>
      <button
        type="button"
        onClick={(e) => {
          // Space and Enter still belong to the practice.
          e.currentTarget.blur()
          toggle()
        }}
        aria-label={label}
        aria-pressed={isKnown}
        className={`${ICON_BUTTON} ${isKnown ? '!text-indigo-600 dark:!text-indigo-300' : ''}`}
      >
        {isKnown ? <IconCheckFilled className="h-[18px] w-[18px]" /> : <IconCheck className="h-[18px] w-[18px]" />}
      </button>
    </Tooltip>
  )
}

export default memo(KnownWord)
