import Tooltip from '@/components/Tooltip'
import { WordBookButton, useWordBookToggle } from '@/components/WordBookButton'
import type { Word } from '@/typings'
import { CTRL } from '@/utils'
import { useHotkeys } from 'react-hotkeys-hook'

/** Adds the word being typed to the word book, by click or by shortcut. */
export default function SaveWord({ word, isTyping, className }: { word: Word; isTyping: boolean; className?: string }) {
  const { isSaved, toggle } = useWordBookToggle(word)

  useHotkeys(
    'ctrl+b',
    (e) => {
      // The word is blurred while the practice is paused, so the change would go unseen.
      if (isTyping && !e.repeat) toggle()
    },
    { enableOnFormTags: true, preventDefault: true },
    [toggle, isTyping],
  )

  return (
    // Drop the focus after a click, so Space and Enter still belong to the practice.
    <div className={className} onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
      <Tooltip content={`${isSaved ? '移出' : '加入'}生词本（${CTRL} + B）`} className="h-full w-full">
        <WordBookButton isSaved={isSaved} onToggle={toggle} className="h-9 w-9" />
      </Tooltip>
    </div>
  )
}
