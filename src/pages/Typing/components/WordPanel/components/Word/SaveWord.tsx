import { BELOW_WORD } from './belowWord'
import Tooltip from '@/components/Tooltip'
import { WordBookButton, useWordBookToggle } from '@/components/WordBookButton'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom } from '@/store'
import type { Word } from '@/typings'
import { useAtomValue } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

type SaveWordProps = { word: Word; isTyping: boolean }

/** Adds the word being typed to the word book, and removes it. */
export function useSaveWordToggle({ word, isTyping }: SaveWordProps) {
  const { t } = useTranslation()
  const { isSaved, toggle } = useWordBookToggle(word)

  useActionHotkey('toggleWordBook', (event) => {
    // The word is blurred while the practice is paused, so the change would go unseen.
    if (isTyping && !event.repeat) toggle()
  })

  return { isSaved, toggle, label: t(isSaved ? 'wordBook.remove' : 'wordBook.add') }
}

/** A button beside the word. The shortcut works as well. */
function SaveWord(props: SaveWordProps) {
  const { isSaved, toggle, label } = useSaveWordToggle(props)
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook

  return (
    // Drop the focus after a click, so Space and Enter still belong to the practice.
    <div onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
      <Tooltip content={label} hotkey={hotkey} {...BELOW_WORD}>
        <WordBookButton isSaved={isSaved} onToggle={toggle} />
      </Tooltip>
    </div>
  )
}

export default memo(SaveWord)
