import type { Session } from '../session'
import { useSessionResults } from '../useSessionResults'
import ShareResultButton from '@/components/ShareCard/ShareResultButton'
import { Button, buttonVariants } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import BackupReminder from '@/pages/Typing/components/ResultScreen/BackupReminder'
import { isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'

/** More would not fit without scrolling, and nobody looks at that many. */
const MAX_TROUBLE_WORDS = 9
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
  const results = useSessionResults(session, dictionaryName)
  const { missed, shareSource } = results
  const troubleWords = results.troubleWords.slice(0, MAX_TROUBLE_WORDS)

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

  return (
    <div className="scroll-fade flex w-full flex-1 overflow-y-auto px-16">
      <section aria-label={t('result.label')} className="m-auto w-full max-w-2xl py-6">
        <h2 className="text-[26px] leading-9 font-semibold text-foreground">{results.title}</h2>
        <p className="mt-0.5 text-[15px] text-muted-foreground">{title}</p>
        {results.facts.length > 0 && (
          <dl className="mt-6 flex gap-9">
            {results.facts.map(({ value, name }) => (
              <div key={name} className="flex flex-col-reverse">
                <dt className="text-[13px] text-muted-foreground">{name}</dt>
                <dd className="text-[26px] leading-9 font-semibold text-foreground tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {troubleWords.length > 0 && (
          <>
            <h3 className="mt-7 mb-2.5 text-[15px] font-semibold text-foreground">{t('sentence.result.trouble')}</h3>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(11.5rem,1fr))] gap-2.5">
              {troubleWords.map(({ word, count, isPeeked }) => (
                <li key={word} className="rounded-lg border border-border px-3.5 py-2.5">
                  <span lang="en" translate="no" className="block truncate font-mono text-[17px] font-semibold text-foreground">
                    {word}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-muted-foreground">
                    {count > 0
                      ? t('sentence.result.mistakes', { total: count })
                      : t(isPeeked ? 'sentence.result.peeked' : 'sentence.result.slow')}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-7 min-h-6 text-[15px] text-secondary-foreground">
          {isBackToEarlier && <p>{t('sentence.result.earlier')}</p>}
          {!hasMore && <p>{t('sentence.result.finishedDictionary')}</p>}
          {!!dueTomorrow && <p>{t('sentence.result.tomorrow', { total: dueTomorrow })}</p>}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="button" size="lg" className="gap-2" onClick={onNext}>
            {t(hasMore ? 'sentence.result.more' : 'sentence.result.others')}
            <Kbd isOnColor>Enter</Kbd>
          </Button>
          {missed.length > 0 && (
            <Button type="button" variant="outline" size="lg" onClick={() => onRetry(missed)}>
              {t('sentence.result.retry', { total: missed.length })}
            </Button>
          )}
          {!hasMore && (
            <Button type="button" variant="outline" size="lg" onClick={onRestart}>
              {t('sentence.result.restart')}
            </Button>
          )}
          {shareSource && <ShareResultButton source={shareSource} className={buttonVariants({ variant: 'ghost', size: 'lg' })} />}
        </div>
        <BackupReminder className="mt-7" />
      </section>
    </div>
  )
}
