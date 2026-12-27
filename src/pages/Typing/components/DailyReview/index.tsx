import { PracticeStatusContext } from '../../store'
import { useReviewCount, useStartReview } from './useDailyReview'
import Tooltip from '@/components/Tooltip'
import { GHOST_BUTTON, PANEL, PRIMARY_BUTTON, TOOL_LABEL } from '@/components/ui/styles'
import { currentDictIdAtom, hasSeenReviewIntroAtom } from '@/store'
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
  const count = useReviewCount(`${currentDictId}/${isFinished}/${isSavingLastWord}/${revision}`)
  const startReview = useStartReview()

  const start = async () => {
    // Every due word can be gone from its dictionary.
    if (!(await startReview())) setRevision((old) => old + 1)
  }

  if (count === 0) return null

  const label = t('dailyReview.start', { total: count })
  return (
    <div className="relative ml-1 shrink-0 lg:ml-2">
      <Tooltip content={t('dailyReview.tooltip', { total: count })} placement="bottom">
        <button
          type="button"
          aria-label={label}
          onClick={(e) => {
            e.currentTarget.blur()
            start()
          }}
          className="flex h-8 items-center whitespace-nowrap rounded-md bg-indigo-50 px-1.5 text-sm font-medium tabular-nums text-indigo-600 transition-colors hover:bg-indigo-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30 lg:px-3"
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
      className={`${PANEL} absolute left-0 top-full z-20 mt-2 w-80 whitespace-normal p-4 text-left`}
    >
      <h2 className="text-[15px] font-medium text-gray-900 dark:text-gray-100">{t('dailyReview.introTitle')}</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
        {t('dailyReview.introDetail', { days: REVIEW_INTERVALS.join(t('dailyReview.separator')) })}
      </p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">{t('dailyReview.introKnown')}</p>
      <div className="mt-3 flex justify-end gap-1.5">
        <button type="button" className={GHOST_BUTTON} onClick={close}>
          {t('dailyReview.introClose')}
        </button>
        <button
          type="button"
          className={PRIMARY_BUTTON}
          onClick={() => {
            close()
            onStart()
          }}
        >
          {t('gallery.startReview')}
        </button>
      </div>
    </section>
  )
}
