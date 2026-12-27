import type { Session } from './session'
import { getItems, getTroubleWords } from './session'
import { getTotals } from './totals'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** What there is to say about a finished session, for a computer and a phone. */
export function useSessionResults(session: Session, dictionaryName: string) {
  const { t } = useTranslation()
  const { count, cleanCount, wpm, accuracy, seconds } = getTotals(session)
  const troubleWords = useMemo(() => getTroubleWords(session), [session])
  const missed = useMemo(() => {
    const items = getItems(session).filter(({ key }) => session.results[key]?.mistakes.length)
    return Array.from(new Map(items.map(({ word, dict }) => [word, { word, dict }])).values())
  }, [session])

  const shareSource = useMemo(
    () => ({
      name: dictionaryName,
      part: t('share.card.sentences', { total: count }),
      wpm,
      accuracy,
      seconds,
      // The words that the typed sentences are for.
      words: Array.from(new Set(getItems(session).flatMap(({ key, word }) => (session.results[key] ? word : [])))),
    }),
    [session, dictionaryName, count, wpm, accuracy, seconds, t],
  )

  const heading =
    count === 0 ? 'skipped' : session.isRetry ? 'retryTitle' : cleanCount === count ? ('perfect' as const) : ('title' as const)
  const facts = [
    { value: `${count}`, name: t('sentence.result.sentences') },
    { value: `${cleanCount}`, name: t('sentence.result.clean') },
    { value: `${wpm}`, name: 'WPM' },
    { value: `${accuracy}%`, name: t('result.accuracy') },
  ]
  return {
    title: t(`sentence.result.${heading}`),
    facts: count > 0 ? facts : [],
    troubleWords,
    /** The sentences to type once more. */
    missed,
    shareSource: wpm > 0 ? shareSource : undefined,
  }
}
