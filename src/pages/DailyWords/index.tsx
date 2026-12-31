import Play from './Play'
import Results from './Results'
import TierButton from './TierButton'
import type { Bank } from './useBank'
import { useBank } from './useBank'
import { useToday } from './useToday'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { PageLoading } from '@/components/PageShell'
import PhoneFrame from '@/components/phone/PhoneFrame'
import { usePhonePractice } from '@/components/phone/usePhonePractice'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { currentDictInfoAtom } from '@/store'
import { clueGuessRoundsAtom, clueGuessTierAtom, readRounds } from '@/store/clueGuessAtom'
import type { Tier } from '@/utils/clueGuess/game'
import { TIERS } from '@/utils/clueGuess/game'
import type { Round } from '@/utils/clueGuess/rounds'
import { getDailyRound, getNextRound, isDone } from '@/utils/clueGuess/rounds'
import { useAtom, useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Five words to guess from their phrases, the same for everyone on a day, and more for those who want them. */
export default function DailyWordsPage() {
  const isPhone = useIsPhone()
  const { t } = useTranslation()
  const { bank, hasFailed, reload } = useBank()

  const close = useBackToPractice()
  useLeaveOnEscape(close)

  if (bank) return <Rounds bank={bank} onClose={close} />
  const content = (
    <PageFrame title={t('dailyWords.title')} onClose={close}>
      {hasFailed ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center pb-16">
          <div role="alert">
            <EmptyMessage title={t('dailyWords.loadFailed')} detail={t('dailyWords.loadFailedDetail')} />
          </div>
          <Button type="button" variant="secondary" onClick={reload} className="-mt-12">
            {t('common.retry')}
          </Button>
        </div>
      ) : (
        <PageLoading />
      )}
    </PageFrame>
  )
  return isPhone ? <PhoneFrame>{content}</PhoneFrame> : content
}

/** What every page with keys on a phone does. */
function PhonePractice({ children, hasKeys }: { children: ReactNode; hasKeys: boolean }) {
  usePhonePractice()
  return <PhoneFrame hasKeys={hasKeys}>{children}</PhoneFrame>
}

function Rounds({ bank, onClose }: { bank: Bank; onClose: () => void }) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const today = useToday()
  const rounds = useAtomValue(clueGuessRoundsAtom)
  // Those who learn another language see at once what this is about.
  const isEnglish = ['en', 'code'].includes(useAtomValue(currentDictInfoAtom).language)
  const [tier, setTier] = useAtom(clueGuessTierAtom)

  const [round, setRound] = useState<Round>(() => getDailyRound(bank, today))
  const doneCount = rounds[round.key]?.length ?? 0
  // The atom learns only after the first render what another tab has saved while no page showed it.
  const [firstRounds] = useState(readRounds)
  // The last word stays on show until the user goes on, and it is done by then.
  const [isPlaying, setIsPlaying] = useState(() => !isDone(round, firstRounds))
  const [index, setIndex] = useState(() => firstRounds[round.key]?.length ?? 0)

  const open = (next: Round) => {
    setRound(next)
    setIsPlaying(!isDone(next, rounds))
    setIndex(rounds[next.key]?.length ?? 0)
  }
  const todayRound = getDailyRound(bank, today)
  // A round that was begun before midnight can be finished, and its results stay until the user goes on.
  const isOver = round.isDaily && round.key !== today && doneCount === 0
  if (isOver) open(todayRound)

  const hasNewDay = round.key !== today && !isDone(todayRound, rounds)
  const next = hasNewDay ? todayRound : getNextRound(bank, today, rounds)
  const total = round.words.length
  const isShowingWords = isPlaying && index < total
  const content = (
    <PageFrame
      title={round.isDaily ? (isEnglish ? t('dailyWords.title') : t('dailyWords.titleEnglish')) : t('dailyWords.more')}
      tabTitle={t('dailyWords.title')}
      meta={isShowingWords ? `${index + 1} / ${total}` : undefined}
      actions={
        !isPhone && (
          <Segmented
            label={t('dailyWords.tier.label')}
            options={TIERS.map((value: Tier) => ({ value, name: t(`dailyWords.tier.${value}`) }))}
            value={tier}
            onChange={setTier}
          />
        )
      }
      sideAction={isPhone && <TierButton value={tier} onChange={setTier} />}
      onClose={onClose}
    >
      {isShowingWords ? (
        <Play key={round.key} bank={bank} round={round} firstIndex={index} onIndex={setIndex} onFinish={() => setIsPlaying(false)} />
      ) : (
        <Results
          key={round.key}
          bank={bank}
          round={round}
          results={rounds[round.key] ?? []}
          onMore={next && (() => open(next))}
          hasNewDay={hasNewDay}
        />
      )}
    </PageFrame>
  )
  return isPhone ? <PhonePractice hasKeys={isShowingWords}>{content}</PhonePractice> : content
}
