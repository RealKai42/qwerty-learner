import type { Session } from '../session'
import { getItems, getTroubleWords } from '../session'
import { getTotals } from '../totals'
import ShareResultButton from '@/components/ShareCard/ShareResultButton'
import { GHOST_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import { isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useMemo } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'

/** More would not fit without scrolling, and nobody looks at that many. */
const MAX_TROUBLE_WORDS = 9
const LARGE = '!h-10 !px-5 !text-[15px]'

type ResultsProps = {
  session: Session
  title: string
  /** For the share picture. */
  dictionaryName: string
  /** How many sentences come back tomorrow, or `undefined` until that is known. */
  dueTomorrow: number | undefined
  /** Whether the dictionary has another group. */
  hasMore: boolean
  /** Whether that is one from before, which the user has left out. */
  isBackToEarlier: boolean
  onNext: () => void
  onRestart: () => void
  onRetry: (items: { word: string; dict: string }[]) => void
}

export default function Results(props: ResultsProps) {
  const { session, title, dictionaryName, dueTomorrow, hasMore, isBackToEarlier, onNext, onRestart, onRetry } = props
  const { t } = useTranslation()
  const { count, cleanCount, wpm, accuracy, seconds } = getTotals(session)
  const troubleWords = useMemo(() => getTroubleWords(session).slice(0, MAX_TROUBLE_WORDS), [session])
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

  useHotkeys(
    'enter',
    (event) => {
      if (isControlFocused()) return
      event.preventDefault()
      // Still held down from the last sentence.
      if (event.repeat) return
      onNext()
    },
    { ignoreEventWhen: isDialogOpen },
    [onNext],
  )

  const facts = [
    { value: `${count}`, name: t('sentence.result.sentences') },
    { value: `${cleanCount}`, name: t('sentence.result.clean') },
    { value: `${wpm}`, name: 'WPM' },
    { value: `${accuracy}%`, name: t('result.accuracy') },
  ]
  const heading =
    count === 0 ? 'skipped' : session.isRetry ? 'retryTitle' : cleanCount === count ? ('perfect' as const) : ('title' as const)

  return (
    <div className="scroll-fade flex w-full flex-1 overflow-y-auto px-16">
      <section aria-label={t('result.label')} className="m-auto w-full max-w-2xl py-6">
        <h2 className="text-[26px] font-semibold leading-9 text-gray-900 dark:text-gray-100">{t(`sentence.result.${heading}`)}</h2>
        <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">{title}</p>
        {count > 0 && (
          <dl className="mt-6 flex gap-9">
            {facts.map(({ value, name }) => (
              <div key={name} className="flex flex-col-reverse">
                <dt className="text-[13px] text-gray-500 dark:text-gray-400">{name}</dt>
                <dd className="text-[26px] font-semibold tabular-nums leading-9 text-gray-900 dark:text-gray-100">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {troubleWords.length > 0 && (
          <>
            <h3 className="mb-2.5 mt-7 text-[15px] font-semibold text-gray-900 dark:text-gray-100">{t('sentence.result.trouble')}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-2.5">
              {troubleWords.map(({ word, count, isPeeked }) => (
                <li key={word} className="rounded-lg border border-gray-200 px-3.5 py-2.5 dark:border-gray-700">
                  <span
                    lang="en"
                    translate="no"
                    className="block truncate font-mono text-[17px] font-semibold text-gray-900 dark:text-gray-100"
                  >
                    {word}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-gray-500 dark:text-gray-400">
                    {count > 0
                      ? t('sentence.result.mistakes', { total: count })
                      : t(isPeeked ? 'sentence.result.peeked' : 'sentence.result.slow')}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 min-h-[1.5rem] text-[15px] text-gray-700 dark:text-gray-300">
          {isBackToEarlier && <p>{t('sentence.result.earlier')}</p>}
          {!hasMore && <p>{t('sentence.result.finishedDictionary')}</p>}
          {!!dueTomorrow && <p>{t('sentence.result.tomorrow', { total: dueTomorrow })}</p>}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className={`gap-2 ${PRIMARY_BUTTON} ${LARGE}`} onClick={onNext}>
            {t(hasMore ? 'sentence.result.more' : 'sentence.result.others')}
            <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
          </button>
          {missed.length > 0 && (
            <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={() => onRetry(missed)}>
              {t('sentence.result.retry', { total: missed.length })}
            </button>
          )}
          {!hasMore && (
            <button type="button" className={`${OUTLINE_BUTTON} ${LARGE}`} onClick={onRestart}>
              {t('sentence.result.restart')}
            </button>
          )}
          {wpm > 0 && <ShareResultButton source={shareSource} className={`${GHOST_BUTTON} ${LARGE}`} />}
        </div>
        <BackupReminder className="mt-7" />
      </section>
    </div>
  )
}
