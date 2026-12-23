import Tooltip from '@/components/Tooltip'
import { WordBookButton, useWordBookToggle } from '@/components/WordBookButton'
import type { Word } from '@/typings'
import { CTRL } from '@/utils'
import { useHotkeys } from 'react-hotkeys-hook'

/** Adds the word being typed to the word book, by click or by shortcut. */
export default function SaveWord({ word, className }: { word: Word; className?: string }) {
  const { isSaved, toggle } = useWordBookToggle(word)

  useHotkeys(
    'ctrl+b',
    (e) => {
      if (!e.repeat) toggle()
    },
    { enableOnFormTags: true, preventDefault: true },
    [toggle],
  )

  return (
    <div className={className}>
      <Tooltip content={`${isSaved ? '移出' : '加入'}生词本（${CTRL} + B）`} className="h-full w-full">
        <WordBookButton isSaved={isSaved} onToggle={toggle} className="h-9 w-9" />
      </Tooltip>
    </div>
  )
}
