import Tooltip from '@/components/Tooltip'
import { WordBookButton, useWordBookToggle } from '@/components/WordBookButton'
import { useActionHotkey } from '@/hooks/useActionHotkey'
import { hotkeyConfigAtom } from '@/store'
import type { Word } from '@/typings'
import { withHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

/** Adds the word being typed to the word book, by click or by shortcut. */
function SaveWord({ word, isTyping }: { word: Word; isTyping: boolean }) {
  const { t } = useTranslation()
  const { isSaved, toggle } = useWordBookToggle(word)

  const hotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook

  useActionHotkey('toggleWordBook', (event) => {
    // The word is blurred while the practice is paused, so the change would go unseen.
    if (isTyping && !event.repeat) toggle()
  })

  return (
    // Drop the focus after a click, so Space and Enter still belong to the practice.
    <div onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
      <Tooltip content={withHotkey(t(isSaved ? 'wordBook.remove' : 'wordBook.add'), hotkey)}>
        <WordBookButton isSaved={isSaved} onToggle={toggle} />
      </Tooltip>
    </div>
  )
}

export default memo(SaveWord)
