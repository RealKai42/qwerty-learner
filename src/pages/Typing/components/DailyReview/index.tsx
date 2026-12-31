import { PracticeStatusContext } from '../../store'
import { useReviewCount, useStartReview } from './useDailyReview'
import Tooltip from '@/components/Tooltip'
import { Button } from '@/components/ui/button'
import { PANEL, TOOL_LABEL } from '@/components/ui/styles'
import { currentDictIdAtom, currentDictInfoAtom, hasSeenReviewIntroAtom } from '@/store'
import { REVIEW_INTERVALS } from '@/utils/review/schedule'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconReview from '~icons/tabler/calendar-repeat'

/** Leads to the words that are due today. Without one, there is nothing to see. */
export default function DailyReviewButton() {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping, isFinished, isSavingLastWord } = useContext(PracticeStatusContext)!
  const currentDictId = useAtomValue(currentDictIdAtom)
  const [revision, setRevision] = useState(0)
  const { total: count, freshCount } = useReviewCount(`${currentDictId}/${isFinished}/${isSavingLastWord}/${revision}`)
  const startReview = useStartReview()

  const start = async () => {
    // Every due word can be gone from its dictionary.
    if (!(await startReview())) setRevision((old) => old + 1)
  }

  if (count === 0) return null

  const label = t('dailyReview.start', { total: count })
  return (
    <div className="relative ml-1 shrink-0 lg:ml-2">
      <Tooltip
        content={
          freshCount > 0 ? t('dailyReview.tooltipNew', { total: count, news: freshCount }) : t('dailyReview.tooltip', { total: count })
        }
        placement="bottom"
      >
        <button
          type="button"
          aria-label={label}
          onClick={(e) => {
            e.currentTarget.blur()
            start()
          }}
          className="flex h-8 items-center rounded-md bg-brand-soft px-1.5 text-sm font-medium whitespace-nowrap text-brand tabular-nums transition-colors hover:bg-brand-soft-hover focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring lg:px-3"
        >
          <span className="flex items-center gap-1 lg:hidden lg:[&:lang(en)]:flex xl:[&:lang(en)]:hidden">
            <IconReview className="h-4 w-4" />
            {count}
          </span>
          <span className={TOOL_LABEL}>{label}</span>
        </button>
      </Tooltip>
      <Intro onStart={start} isTyping={isTyping} />
    </div>
  )
}

/** Explains the reviews once, the first time that there are words to review. */
function Intro({ onStart, isTyping }: { onStart: () => void; isTyping: boolean }) {
  const { t } = useTranslation()
  const [hasSeen, setHasSeen] = useAtom(hasSeenReviewIntroAtom)
  const isEnglish = useAtomValue(currentDictInfoAtom).language === 'en'
  // It stays for this visit, hidden while the user types, but does not come back on the next one.
  const [isOpen, setIsOpen] = useState(!hasSeen)
  useEffect(() => {
    if (isOpen && isTyping) setHasSeen(true)
  }, [isOpen, isTyping, setHasSeen])

  if (!isOpen || isTyping) return null

  const close = () => {
    setHasSeen(true)
    setIsOpen(false)
  }

  return (
    <section
      aria-label={t('dailyReview.introTitle')}
      className={`${PANEL} absolute top-full left-0 z-20 mt-2 w-80 p-4 text-left whitespace-normal`}
    >
      <h2 className="text-[15px] font-medium text-foreground">{t('dailyReview.introTitle')}</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-secondary-foreground">
        {isEnglish
          ? t('dailyReview.introCards')
          : t('dailyReview.introDetail', { days: REVIEW_INTERVALS.join(t('dailyReview.separator')) })}
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-secondary-foreground">{t('dailyReview.introKnown')}</p>
      <div className="mt-3 flex justify-end gap-1.5">
        <Button type="button" variant="ghost" onClick={close}>
          {t('dailyReview.introClose')}
        </Button>
        <Button
          type="button"

          onClick={() => {
            close()
            onStart()
          }}
        >
          {t('gallery.startReview')}
        </Button>
      </div>
    </section>
  )
}
