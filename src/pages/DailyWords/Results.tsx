import type { Bank } from './useBank'
import { copyText } from '@/components/CopyLink'
import { WordBookButton } from '@/components/WordBookButton'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useStableCallback } from '@/hooks/useStableCallback'
import type { Word } from '@/typings'
import type { WordResult } from '@/utils/clueGuess/game'
import { getRoundTier, suggestTier } from '@/utils/clueGuess/game'
import type { Round } from '@/utils/clueGuess/rounds'
import { useIsInWordBook, useToggleWordBook } from '@/utils/db/word-book'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconBookmark from '~icons/tabler/bookmark'
import IconCheck from '~icons/tabler/check'

type ResultsProps = {
  bank: Bank
  round: Round
  results: WordResult[]
  /** Missing when all rounds are played. */
  onMore?: () => void
  /** The day has changed, and `onMore` opens its words. */
  hasNewDay: boolean
}

export default function Results({ bank, round, results, onMore, hasNewDay }: ResultsProps) {
  const { t, i18n } = useTranslation()
  const isPhone = useIsPhone()
  const [copyState, setCopyState] = useState<'copied' | 'copyFailed'>()
  const count = results.filter(({ isGuessed }) => isGuessed).length
  const hints = results.reduce((sum, result) => sum + (result.isGuessed ? result.hints : 0), 0)
  const tier = t(`dailyWords.tier.${getRoundTier(results)}`)
  const suggestion = suggestTier(results)
  const moreText = t(hasNewDay ? 'dailyWords.result.today' : 'dailyWords.result.more')

  const copy = async () => {
    const marks = results.map(({ isGuessed, hints }) => (!isGuessed ? '○' : hints === 0 ? '●' : '◐')).join('')
    const title = round.isDaily ? `${t('dailyWords.title')} ${round.key}` : t('dailyWords.title')
    const text = t('dailyWords.result.copyText', { title, tier, count, total: results.length, hints, marks })
    setCopyState((await copyText(text)) ? 'copied' : 'copyFailed')
  }

  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.repeat || isKeyTaken(event) || isKeyForControl(event)) return
    event.preventDefault()
    onMore?.()
  })
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  const status = (
    <p role="status" className="min-h-5 text-sm text-muted-foreground phone:text-center">
      {copyState && t(`dailyWords.result.${copyState}`)}
    </p>
  )

  return (
    <>
      <div className="-mx-column flex min-h-0 flex-1 flex-col overflow-y-auto px-column not-phone:mx-0 not-phone:px-0">
        <div className="mx-auto my-auto w-full max-w-[640px] py-4 phone:mt-0">
          <h2 className="text-3xl font-semibold text-foreground phone:text-[28px]">{t('dailyWords.result.title', { count })}</h2>
          <p className="mt-2 text-[15px] text-muted-foreground">
            {t(count > 0 ? 'dailyWords.result.detail' : 'dailyWords.result.detailNone', { tier, hints })}
            {suggestion &&
              `${i18n.language === 'zh' ? '' : ' '}${t(suggestion.isHarder ? 'dailyWords.result.tryHarder' : 'dailyWords.result.tryEasier', { tier: t(`dailyWords.tier.${suggestion.tier}`) })}`}
          </p>
          <ul className="mt-5 divide-y divide-border border-y border-border">
            {results.map((result) => (
              <ResultRow key={result.word} bank={bank} result={result} />
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            {t(hasNewDay ? 'dailyWords.result.newDay' : onMore ? 'dailyWords.result.tomorrow' : 'dailyWords.result.allPlayed')}
          </p>
          {!isPhone && (
            <div className="mt-4 flex items-center gap-3">
              {onMore && (
                <Button type="button" size="lg" onClick={onMore}>
                  {moreText}
                </Button>
              )}
              <Button type="button" size="lg" variant="outline" onClick={copy}>
                {t('dailyWords.result.copy')}
              </Button>
              {status}
            </div>
          )}
        </div>
      </div>
      {isPhone && (
        <div className="shrink-0 space-y-2 pt-1 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {copyState && status}
          <div className="flex gap-2.5">
            <button type="button" className={PHONE_BUTTON} onClick={copy}>
              {t('dailyWords.result.copy')}
            </button>
            {onMore && (
              <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={onMore}>
                {moreText}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function ResultRow({ bank, result: { word, isGuessed, hints } }: { bank: Bank; result: WordResult }) {
  const { t } = useTranslation()
  const question = bank.find(word)
  return (
    <li className="flex min-h-16 items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span lang="en" translate="no" className="text-xl font-semibold text-foreground select-text">
            {word}
          </span>
          <span className={`text-sm ${isGuessed ? 'text-success' : 'text-muted-foreground'}`}>
            {!isGuessed
              ? t('dailyWords.result.missed')
              : hints === 0
                ? t('dailyWords.result.noHint')
                : t('dailyWords.result.hints', { count: hints })}
          </span>
        </p>
        {question && <p className="text-sm text-muted-foreground">{question.meaning}</p>}
      </div>
      {question && <SaveWord question={question} isGuessed={isGuessed} />}
    </li>
  )
}

function SaveWord({ question, isGuessed }: { question: ReturnType<Bank['get']>; isGuessed: boolean }) {
  const { t } = useTranslation()
  const { word, dict, trans, usphone, ukphone } = question
  const entry = useMemo<Word>(() => ({ name: word, trans, usphone, ukphone }), [word, trans, usphone, ukphone])
  const isSaved = useIsInWordBook(entry, 'en')
  const toggle = useToggleWordBook(entry, { id: dict, language: 'en', languageCategory: 'en' })
  if (isGuessed) {
    return (
      // The icon ends where the line does, not the room around it.
      <span className="-mr-[7px] phone:-mr-[13px]">
        <WordBookButton isSaved={isSaved} onToggle={toggle} />
      </span>
    )
  }
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={isSaved}
      aria-label={t(isSaved ? 'dailyWords.result.removeLabel' : 'dailyWords.result.addLabel', { word })}
      onClick={toggle}
      // What a finger can press is larger than what is seen.
      className="gap-1.5 phone:-mr-1.5"
    >
      {isSaved ? <IconCheck className="h-4 w-4 text-success" /> : <IconBookmark className="h-4 w-4" />}
      {t(isSaved ? 'dailyWords.result.added' : 'dailyWords.result.addWord')}
    </Button>
  )
}
