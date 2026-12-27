import styles from './index.module.css'
import usePronunciationSound from '@/hooks/usePronunciation'
import type { WordWithIndex } from '@/typings'
import { useTranslation } from 'react-i18next'

/** Later cards appear together, so that a long list is not slow. */
const MAX_DELAYED_CARDS = 12

type WordChipProps = {
  word: WordWithIndex
  wrongCount: number
  index: number
  isPeeked?: boolean
}

/** A word that needs more practice, and why. A click reads it aloud. */
export default function WordChip({ word, wrongCount, index, isPeeked }: WordChipProps) {
  const { t } = useTranslation()
  const { play, stop } = usePronunciationSound(word.name, false, word.notation)
  const trans = word.trans.join('；')
  let reason = t('missedPractice.skipped')
  if (wrongCount > 0) reason = t('errorBook.mistakeCount', { count: wrongCount })
  else if (isPeeked) reason = t('sentence.result.peeked')

  return (
    <li className={`max-w-full ${styles.chip}`} style={{ animationDelay: `${150 + Math.min(index, MAX_DELAYED_CARDS) * 40}ms` }}>
      <button
        type="button"
        className="flex max-w-full flex-col items-start rounded-lg border-2 border-indigo-300 bg-white px-3.5 py-2 text-left transition duration-150 hover:border-indigo-400 hover:shadow-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 active:translate-y-0 active:shadow-none motion-safe:hover:-translate-y-0.5 dark:border-gray-600 dark:bg-gray-800 dark:hover:border-indigo-400"
        title={t('result.readWord', { word: word.name })}
        onClick={(e) => {
          stop()
          play()
          e.currentTarget.blur()
        }}
      >
        <span className="flex max-w-full items-baseline gap-2.5">
          <span className="min-w-0 wrap-break-word font-mono text-[22px] leading-8 text-gray-700 dark:text-gray-100">{word.name}</span>
          <span className="shrink-0 text-xs tabular-nums text-indigo-500 dark:text-indigo-300">{reason}</span>
        </span>
        <span className="line-clamp-2 max-w-60 text-[13px] leading-5 text-gray-500 dark:text-gray-400" title={trans}>
          {trans}
        </span>
      </button>
    </li>
  )
}
