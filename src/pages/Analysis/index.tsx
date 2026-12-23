import HoverTips from './components/HoverTips'
import KeyboardSection, { hasKeyboardStats } from './components/KeyboardSection'
import PracticeSection from './components/PracticeSection'
import SpeedSection from './components/SpeedSection'
import WordsSection from './components/WordsSection'
import { useStats } from './hooks/useStats'
import styles from './index.module.css'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { isOpenDarkModeAtom } from '@/store'
import { toDay } from '@/utils/review/schedule'
import { useSetAtom } from 'jotai'
import { useCallback, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const GROUPS = ['words', 'practice', 'speed', 'keyboard'] as const

export default function Analysis() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setIsOpenDarkMode = useSetAtom(isOpenDarkModeAtom)
  const stats = useStats()
  const [today] = useState(() => toDay(new Date()))

  const onBack = useCallback(() => navigate('/'), [navigate])
  useHotkeys('ctrl+d', () => setIsOpenDarkMode((old) => !old), { enableOnFormTags: true, preventDefault: true })
  useHotkeys('esc', onBack, { preventDefault: true })
  // Enter also presses the button that has the focus, and is easily pressed after a day is chosen in the calendar.
  useHotkeys('enter', onBack, {
    preventDefault: true,
    ignoreEventWhen: (event) => event.target instanceof Element && event.target.closest('button, a, [role="application"]') !== null,
  })

  const showGroup = (group: string) => {
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    document.getElementById(`stats-${group}`)?.scrollIntoView({ behavior })
  }

  const isEmpty = stats?.words.length === 0
  // The keyboard needs some practice first.
  const groups = GROUPS.filter((group) => group !== 'keyboard' || (stats && hasKeyboardStats(stats)))
  return (
    <PageFrame
      title={t('analysis.title')}
      actions={
        stats &&
        !isEmpty && (
          <nav aria-label={t('analysis.title')} className="flex">
            {groups.map((group) => (
              <button
                key={group}
                type="button"
                onClick={() => showGroup(group)}
                className="h-8 whitespace-nowrap rounded-md px-2.5 text-sm text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                {t(`analysis.groups.${group}`)}
              </button>
            ))}
          </nav>
        )
      }
      onClose={onBack}
    >
      {/* Only long-time users have enough records to see it. */}
      {stats === undefined && (
        <p
          role="status"
          className={`${styles.loading} flex flex-1 items-center justify-center pb-16 text-sm text-gray-500 dark:text-gray-400`}
        >
          {t('analysis.loading')}
        </p>
      )}
      {stats === null && <EmptyMessage title={t('errorBook.loadFailed')} detail={t('analysis.loadFailedDetail')} />}
      {isEmpty && <EmptyMessage title={t('analysis.empty')} detail={t('analysis.emptyDetail')} />}
      {stats && !isEmpty && (
        <HoverTips>
          <div
            className={`${styles.page} customized-scrollbar -mx-3 mt-5 flex-1 divide-y divide-gray-200 overflow-y-auto overflow-x-hidden border-t border-gray-200 px-3 dark:divide-gray-700 dark:border-gray-700`}
          >
            <WordsSection stats={stats} today={today} />
            <PracticeSection stats={stats} today={today} />
            <SpeedSection stats={stats} today={today} />
            <KeyboardSection stats={stats} />
          </div>
        </HoverTips>
      )}
    </PageFrame>
  )
}
