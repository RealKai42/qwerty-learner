import type { TroubleWord } from '../stats/collectTexts'
import { useTranslation } from 'react-i18next'

/** The words with the most mistakes in the sentences. */
export default function Chips({ words }: { words: TroubleWord[] }) {
  const { t } = useTranslation()
  return (
    <ul className="flex flex-wrap gap-2">
      {words.map(({ word, count, isPeeked }) => (
        <li
          key={word}
          data-tip={`${word}\n${count > 0 ? t('analysis.mistakes.tip', { total: count }) : ''}${
            isPeeked ? t('analysis.texts.peeked') : ''
          }`}
          className="flex max-w-full cursor-default items-baseline gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-base text-gray-900 dark:bg-indigo-500/20 dark:text-gray-100"
        >
          <span className="truncate">{word}</span>
          {count > 1 && <span className="text-[13px] tabular-nums text-gray-500 dark:text-gray-400">×{count}</span>}
        </li>
      ))}
    </ul>
  )
}
