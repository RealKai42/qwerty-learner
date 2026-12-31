import LanguageReview from './LanguageReview'
import Play from './Play'
import Settings from './Settings'
import Start from './Start'
import Summary from './Summary'
import type { LastStep } from './useCards'
import { useTakeBack } from './useCards'
import { useOtherReview } from './useOtherReview'
import { useSession } from './useSession'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { PageLoading } from '@/components/PageShell'
import PhoneFrame from '@/components/phone/PhoneFrame'
import { usePhonePractice } from '@/components/phone/usePhonePractice'
import { Button } from '@/components/ui/button'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { usePlanSettings } from '@/pages/Typing/components/DailyReview/useDailyReview'
import { useCorrectAccent } from '@/pages/Typing/hooks/useCorrectAccent'
import { currentDictInfoAtom } from '@/store'
import { memorizeConfigAtom } from '@/store/memorizeAtom'
import { useAreKnownWordsReady } from '@/utils/db/known-words'
import { loadNewWord } from '@/utils/memorize'
import { useAtomValue, useSetAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'

/** What every page with keys on a phone does. */
function PhonePractice({ children }: { children: ReactNode }) {
  usePhonePractice()
  return <PhoneFrame hasKeys>{children}</PhoneFrame>
}

/** The words of today on cards: the ones that are due, and some new ones. */
export default function MemorizePage() {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const close = useBackToPractice()
  useLeaveOnEscape(close)
  useCorrectAccent()

  // The review of today begins at once. It has no new words for those who have never asked for them.
  const [params] = useSearchParams()
  const [isDirect] = useState(() => params.has('review'))
  const setConfig = useSetAtom(memorizeConfigAtom)
  // The English words that are due while another language is practiced. Its new words are not in the current dictionary.
  const [isBesideLanguage, setIsBesideLanguage] = useState(false)
  const settings = usePlanSettings(!isDirect && !isBesideLanguage)
  const [isPlaying, setIsPlaying] = useState(isDirect)
  const { session, hasFailed, load, clear, reopen } = useSession(settings, useAreKnownWordsReady(), isPlaying)
  const [progress, setProgress] = useState<string>()

  const takeBack = useTakeBack()
  const [lastStep, setLastStep] = useState<LastStep>()
  const [hasFinished, setHasFinished] = useState(false)
  const finish = (step?: LastStep) => {
    setHasFinished(true)
    setLastStep(step)
    clear()
    setIsPlaying(false)
    load()
  }
  const undoLast = async () => {
    if (!lastStep) return
    setLastStep(undefined)
    await takeBack(lastStep)
    reopen(lastStep.queue)
    setIsPlaying(true)
  }
  const more = async () => {
    const next = await load(true)
    const hasMore = !!next && next.words.length > 0
    if (hasMore) {
      setLastStep(undefined)
      setIsPlaying(true)
    }
    // After a failure, the page says so itself.
    return hasMore || !next
  }

  const isOtherLanguage = useAtomValue(currentDictInfoAtom).language !== 'en' && !isBesideLanguage
  const otherReview = useOtherReview(!isOtherLanguage && !isBesideLanguage && !isPlaying)
  const renderFailure = (onRetry: () => void) => (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center pb-16">
      <div role="alert">
        <EmptyMessage title={t('memorize.loadFailed')} detail={t('memorize.loadFailedDetail')} />
      </div>
      <Button type="button" variant="secondary" onClick={onRetry} className="-mt-12">
        {t('common.retry')}
      </Button>
    </div>
  )
  const isShowingCards = isPlaying && !!session && session.words.length > 0
  const content = (
    <PageFrame
      title={t(isDirect ? 'phone.review' : 'memorize.title')}
      meta={isShowingCards ? progress : undefined}
      sideAction={!isOtherLanguage && <Settings />}
      onClose={close}
    >
      {isOtherLanguage ? (
        <LanguageReview
          onClose={close}
          onStartEnglish={() => {
            clear()
            setIsBesideLanguage(true)
            setIsPlaying(true)
            // The settings may stay the same, and then nothing else loads the words. If they change, that load takes the place of this one.
            load()
          }}
          renderFailure={renderFailure}
        />
      ) : hasFailed ? (
        renderFailure(() => load())
      ) : !session ? (
        <PageLoading />
      ) : isShowingCards ? (
        <Play
          key={session.words.map(({ name }) => name).join()}
          session={session}
          onProgress={setProgress}
          onFinish={finish}
          loadNewWord={(exclude) => loadNewWord(session.isMore ? { ...settings, hasFresh: true } : settings, session.isMore, exclude)}
        />
      ) : session.words.length > 0 ? (
        <Start
          session={session}
          settings={settings}
          otherReview={otherReview}
          onStart={() => {
            // Only a start on this page asks for new words, not one in the review of today that goes on after midnight.
            if (!isDirect) setConfig({ hasStarted: true })
            setIsPlaying(true)
          }}
        />
      ) : (
        <Summary
          summary={session.summary}
          settings={settings}
          otherReview={otherReview}
          isBesideLanguage={isBesideLanguage}
          hasFinished={hasFinished}
          onMore={more}
          known={lastStep?.known?.name}
          onUndo={lastStep && undoLast}
          onClose={close}
        />
      )}
    </PageFrame>
  )
  return isPhone ? <PhonePractice>{content}</PhonePractice> : content
}
