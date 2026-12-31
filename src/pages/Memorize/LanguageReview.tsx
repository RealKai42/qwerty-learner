import Bottom from './Bottom'
import OtherReviewLink, { getLanguageName } from './OtherReviewLink'
import { useEnter } from './useEnter'
import { PageLoading } from '@/components/PageShell'
import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { useIsPhone } from '@/hooks/useIsPhone'
import { usePlanSettings, useStartReview } from '@/pages/Typing/components/DailyReview/useDailyReview'
import { currentDictInfoAtom } from '@/store'
import { useAreKnownWordsReady } from '@/utils/db/known-words'
import { countBesideLanguage } from '@/utils/memorize'
import type { TodaysReview } from '@/utils/review'
import { readTodaysReview } from '@/utils/review'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

type LanguageReviewProps = {
  onClose: () => void
  /** Begins the English cards. */
  onStartEnglish: () => void
  /** What to show when the records can't be read. */
  renderFailure: (onRetry: () => void) => ReactNode
}

/** The cards are for English. The words of another language are typed from memory, and this is the way to those of today. */
export default function LanguageReview({ onClose, onStartEnglish, renderFailure }: LanguageReviewProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const { language } = useAtomValue(currentDictInfoAtom)
  const settings = usePlanSettings()
  const isReady = useAreKnownWordsReady()
  const [review, setReview] = useState<TodaysReview & { englishCount: number }>()
  const [hasFailed, setHasFailed] = useState(false)
  const startReview = useStartReview()

  const load = useCallback(() => {
    let isStale = false
    setHasFailed(false)
    Promise.all([
      readTodaysReview(language),
      // The page does without it.
      countBesideLanguage(settings).catch(() => 0),
    ])
      .then(([review, englishCount]) => !isStale && setReview({ ...review, englishCount }))
      .catch((error) => {
        console.error('Failed to read the review of today:', error)
        if (!isStale) setHasFailed(true)
      })
    return () => {
      isStale = true
    }
  }, [language, settings])
  useEffect(() => (isReady ? load() : undefined), [isReady, load])

  const hasWords = !!review && review.count > 0
  const start = async (isMore: boolean) => {
    // Every due word can be gone from its dictionary. They are not counted again.
    if (!(await startReview({ isMore }))) load()
  }
  const act = hasWords ? () => void start(false) : onClose
  useEnter(() => {
    if (review) act()
  })
  if (hasFailed) return <>{renderFailure(load)}</>
  if (!review) return <PageLoading />

  const { count, isDone, hasMore, englishCount } = review
  const name = getLanguageName(t, language)
  const text = t(hasWords ? 'memorize.language.start' : 'memorize.done.back')
  const more = !hasWords && isDone && hasMore ? () => void start(true) : undefined
  const detail = hasWords ? 'how' : !isDone ? 'none' : hasMore ? 'doneMore' : 'done'
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto my-auto w-full max-w-[560px] py-4">
          <h2 className="text-[28px] leading-9 font-semibold text-balance text-foreground">
            {hasWords
              ? t('memorize.language.title', { total: count, name })
              : t(isDone ? 'memorize.language.titleDone' : 'memorize.language.titleNone', { name })}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-secondary-foreground">{t(`memorize.language.${detail}`)}</p>
          {!isPhone && (
            <div className="mt-7 flex gap-3">
              <Button type="button" size="lg" onClick={act} className="gap-2">
                {text}
                <Kbd isOnColor>Enter</Kbd>
              </Button>
              {more && (
                <Button type="button" size="lg" variant="outline" onClick={more}>
                  {t('memorize.language.more')}
                </Button>
              )}
            </div>
          )}
          {englishCount > 0 && <OtherReviewLink count={englishCount} language="en" onClick={onStartEnglish} />}
        </div>
      </div>
      {isPhone && (
        <Bottom>
          <div className="flex gap-2.5">
            {more && (
              <button type="button" className={PHONE_BUTTON} onClick={more}>
                {t('memorize.language.more')}
              </button>
            )}
            <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={act}>
              {text}
            </button>
          </div>
        </Bottom>
      )}
    </>
  )
}
