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
import { useTranslation } from 'react-i18next'

/** A look and a click for most words, and typing the forgotten ones, which come again. New ones are mostly forgotten. */
const SECONDS = { review: 11, new: 24 }

type StartProps = { session: LoadedSession; settings: PlanSettings; onStart: () => void }

/** What there is to do today, before the first card. */
export default function Start({ session, settings, onStart }: StartProps) {
  const { t, i18n } = useTranslation()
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
      className={`${TEXT_LINK} shrink-0 text-brand hover:underline phone:-my-3 phone:min-h-11 phone:px-2`}
    >
      {t('memorize.start.change')}
    </button>
  )
  const minutes = Math.max(1, Math.round((reviewCount * SECONDS.review + newCount * SECONDS.new) / 60))
  const parts = [
    reviewCount > 0 && t('memorize.start.reviews', { total: reviewCount }),
    newCount > 0 && t('memorize.start.news', { total: newCount }),
    t('memorize.start.minutes', { total: minutes }),
  ].filter(Boolean)
  const gap = i18n.language === 'zh' ? '' : ' '

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="mx-auto my-auto w-full max-w-[560px] py-4">
          <h2 className="text-3xl font-semibold text-foreground phone:text-[28px]">{t('memorize.start.title', { total: words.length })}</h2>
          <p className="mt-2 text-[15px] text-secondary-foreground tabular-nums">{parts.join(' · ')}</p>
          <div className="mt-6 space-y-3 border-t border-border pt-5 text-[15px] leading-relaxed text-secondary-foreground">
            <p>
              {t('memorize.start.how')}
              {goal === 'spell' && `${gap}${t('memorize.start.howSpell')}`}
            </p>
            {isBehind && <p>{t('memorize.start.behind')}</p>}
            {hasSource && (
              <div className="flex items-center gap-3">
                <p>{t('memorize.start.source', { name: sourceName })}</p>
                {changeButton}
              </div>
            )}
            {session.summary.progress && (
              <div className="flex items-start gap-3 text-muted-foreground tabular-nums">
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
