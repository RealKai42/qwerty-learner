import usePronunciationSound from '@/hooks/usePronunciation'
import type { WordWithIndex } from '@/typings'
import { useTranslation } from 'react-i18next'

/** A word with mistakes. A click reads it aloud. */
export default function WrongWordRow({ word, wrongCount }: { word: WordWithIndex; wrongCount: number }) {
  const { t } = useTranslation()
  const { play, stop } = usePronunciationSound(word.name, false, word.notation)
  const trans = word.trans.join('；')

  return (
    <li>
      <button
        type="button"
        className="-mx-2.5 flex w-[calc(100%+1.25rem)] items-baseline gap-6 rounded-md px-2.5 py-2.5 text-left transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400 dark:hover:bg-gray-700"
        title={t('result.readWord', { word: word.name })}
        onClick={(e) => {
          stop()
          play()
          e.currentTarget.blur()
        }}
      >
        <span className="max-w-[50%] shrink-0 break-words font-mono text-[15px]">{word.name}</span>
        <span className="min-w-0 flex-1 truncate text-right text-sm text-gray-500 dark:text-gray-400">{trans}</span>
        <span className="shrink-0 text-sm tabular-nums text-gray-500 dark:text-gray-400">
          {t('errorBook.mistakeCount', { count: wrongCount })}
        </span>
      </button>
    </li>
  )
}
