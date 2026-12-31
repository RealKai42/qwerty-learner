import Bottom from './Bottom'
import LearnedLink from './LearnedLink'
import ProgressLine from './ProgressLine'
import { useEnter } from './useEnter'
import { useOpenGallery } from './useOpenGallery'
import type { LoadedSession } from './useSession'
import { PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { TEXT_LINK } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { memorizeConfigAtom } from '@/store/memorizeAtom'
import type { PlanSettings } from '@/utils/memorize'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** A look and a click for most words, and typing the forgotten ones, which come again. New ones are mostly forgotten. */
const SECONDS = { review: 11, new: 24 }

type StartProps = { session: LoadedSession; settings: PlanSettings; otherReview?: ReactNode; onStart: () => void }

/** What there is to do today, before the first card. */
export default function Start({ session, settings, otherReview, onStart }: StartProps) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const { goal, source } = useAtomValue(memorizeConfigAtom)
  const { words, reviewCount, newCount, isBehind } = session
  useEnter(onStart)
  const openGallery = useOpenGallery()

  const dict = words.some(({ kind }) => kind === 'fresh') && settings.place ? idDictionaryMap[settings.place.dictId] : undefined
  const sourceName = source === 'wordBook' ? t('memorize.settings.wordBook') : dict && getDictionaryName(dict)
  const hasSource = !isBehind && newCount > 0 && !!sourceName
  const changeButton = source === 'dict' && (
    <button
      type="button"
      onClick={openGallery}
      className={`${TEXT_LINK} shrink-0 text-brand hover:underline phone:-mx-2 phone:-my-3 phone:min-h-11 phone:px-2`}
    >
      {t('memorize.start.change')}
    </button>
  )
  // Words that were typed in the chapters. The home page counts them as words to review.
  const metCount = words.filter(({ kind }) => kind === 'met').length
  const minutes = Math.max(1, Math.round((reviewCount * SECONDS.review + newCount * SECONDS.new) / 60))
  const parts = [
    reviewCount > 0 && t('memorize.start.reviews', { total: reviewCount }),
    metCount > 0 && t('memorize.start.met', { total: metCount }),
    newCount > metCount && t('memorize.start.news', { total: newCount - metCount }),
    t('memorize.start.minutes', { total: minutes }),
  ].filter(Boolean)

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto my-auto w-full max-w-[560px] py-4">
          <h2 className="text-[28px] leading-9 font-semibold text-foreground">{t('memorize.start.title', { total: words.length })}</h2>
          <p className="mt-2 text-[15px] text-secondary-foreground tabular-nums">{parts.join(t('common.comma'))}</p>
          <div className="mt-6 space-y-3 border-t border-border pt-5 text-[15px] leading-relaxed text-secondary-foreground">
            <p>{t(goal === 'spell' ? 'memorize.start.howSpell' : 'memorize.start.how')}</p>
            {isBehind && settings.newPerDay > 0 && <p>{t('memorize.start.behind')}</p>}
            {hasSource && (
              <div className="flex flex-wrap items-center gap-x-3">
                <p>{t('memorize.start.source', { name: sourceName })}</p>
                {changeButton}
              </div>
            )}
            {session.summary.progress && (
              <div className="space-y-1 text-muted-foreground tabular-nums">
                <ProgressLine progress={session.summary.progress} settings={settings} hasName={!hasSource} />
                {!hasSource && !isBehind && changeButton}
              </div>
            )}
            {session.summary.hasLearned && <LearnedLink />}
          </div>
          {!isPhone && (
            <Button type="button" size="lg" onClick={onStart} className="mt-7 gap-2">
              {t('memorize.start.go')}
              <Kbd isOnColor>Enter</Kbd>
            </Button>
          )}
          {otherReview}
        </div>
      </div>
      {isPhone && (
        <Bottom>
          <button type="button" className={PHONE_PRIMARY_BUTTON} onClick={onStart}>
            {t('memorize.start.go')}
          </button>
        </Bottom>
      )}
    </>
  )
}
