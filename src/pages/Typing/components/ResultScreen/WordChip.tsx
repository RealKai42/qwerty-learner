import { MissedWordNote } from '../WordPanel/components/Example'
import styles from './index.module.css'
import WrittenWord from '@/components/WrittenWord'
import usePronunciationSound from '@/hooks/usePronunciation'
import { getOwnDict } from '@/hooks/useWordAccent'
import { currentDictInfoAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { getPlainWord } from '@/utils/writtenWord'
import { useAtomValue } from 'jotai'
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
  const { play, stop } = usePronunciationSound(word.name, false, word.notation, false, { dict: getOwnDict(word) })
  const { language } = useAtomValue(currentDictInfoAtom)
  const trans = word.trans.join('；')
  let reason = t('missedPractice.skipped')
  if (wrongCount > 0) reason = t('errorBook.mistakeCount', { count: wrongCount })
  else if (isPeeked) reason = t('sentence.result.peeked')

  return (
    <li className={`min-w-0 ${styles.chip}`} style={{ animationDelay: `${150 + Math.min(index, MAX_DELAYED_CARDS) * 40}ms` }}>
      <button
        type="button"
        className="flex h-full w-full flex-col items-start rounded-lg border-2 border-indigo-300 bg-card px-3.5 py-2.5 text-left transition duration-150 hover:border-indigo-400 hover:shadow-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0 active:shadow-none motion-safe:hover:-translate-y-0.5 dark:border-gray-600 dark:hover:border-indigo-400"
        title={t('result.readWord', { word: getPlainWord(word, language) })}
        onClick={(e) => {
          stop()
          play()
          e.currentTarget.blur()
        }}
      >
        <span className="flex max-w-full items-baseline gap-2.5">
          <span className="min-w-0 font-mono text-[22px] leading-8 wrap-break-word text-foreground">
            <WrittenWord name={word.name} notation={word.notation} language={language} />
          </span>
          <span className="shrink-0 text-xs text-brand tabular-nums">{reason}</span>
        </span>
        <span className="line-clamp-1 text-[13px] leading-5 text-muted-foreground" title={trans}>
          {trans}
        </span>
        <MissedWordNote word={word} className="mt-1.5 text-[13px] leading-5" />
      </button>
    </li>
  )
}
