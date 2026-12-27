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
          className="flex max-w-full cursor-default items-baseline gap-1.5 rounded-lg bg-brand-soft px-3 py-1.5 text-base text-foreground"
        >
          <span className="truncate">{word}</span>
          {count > 1 && <span className="text-[13px] text-muted-foreground tabular-nums">×{count}</span>}
        </li>
      ))}
    </ul>
  )
}
