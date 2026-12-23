import HeatmapCharts from './components/HeatmapCharts'
import KeyboardWithBarCharts from './components/KeyboardWithBarCharts'
import LineCharts from './components/LineCharts'
import { useWordStats } from './hooks/useWordStats'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import { isOpenDarkModeAtom } from '@/store'
import dayjs from 'dayjs'
import { useAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useCallback } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const Analysis = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [, setIsOpenDarkMode] = useAtom(isOpenDarkModeAtom)

  const onBack = useCallback(() => {
    navigate('/')
  }, [navigate])

  const changeDarkModeState = () => {
    setIsOpenDarkMode((old) => !old)
  }

  useHotkeys(
    'ctrl+d',
    () => {
      changeDarkModeState()
    },
    { enableOnFormTags: true, preventDefault: true },
    [],
  )

  useHotkeys('enter,esc', onBack, { preventDefault: true })

  const { isEmpty, exerciseRecord, wordRecord, wpmRecord, accuracyRecord, wrongTimeRecord } = useWordStats(
    dayjs().subtract(1, 'year').unix(),
    dayjs().unix(),
  )

  return (
    <PageFrame title={t('analysis.title')} meta={t('analysis.range')} onClose={onBack}>
      {isEmpty ? (
        <EmptyMessage title={t('analysis.empty')} detail={t('analysis.emptyDetail')} />
      ) : (
        <div className="customized-scrollbar -mx-3 mt-5 flex-1 divide-y divide-gray-200 overflow-y-auto border-t border-gray-200 px-3 pb-10 dark:divide-gray-700 dark:border-gray-700">
          <ChartSection title={t('analysis.exerciseHeatmap')}>
            <HeatmapCharts data={exerciseRecord} unit="times" />
          </ChartSection>
          <ChartSection title={t('analysis.wordHeatmap')}>
            <HeatmapCharts data={wordRecord} unit="words" />
          </ChartSection>
          <ChartSection title="WPM" isTall>
            <LineCharts name="WPM" data={wpmRecord} />
          </ChartSection>
          <ChartSection title={t('analysis.accuracyTrend')} isTall>
            <LineCharts name={t('analysis.accuracy')} data={accuracyRecord} suffix="%" />
          </ChartSection>
          <ChartSection title={t('analysis.keyMistakes')} isTall>
            <KeyboardWithBarCharts name={t('analysis.mistakes')} data={wrongTimeRecord} />
          </ChartSection>
        </div>
      )}
    </PageFrame>
  )
}

function ChartSection({ title, isTall = false, children }: { title: string; isTall?: boolean; children: ReactNode }) {
  return (
    <section className="py-6">
      <h2 className="pb-3 text-[15px] font-medium text-gray-900 dark:text-gray-100">{title}</h2>
      <div className={isTall ? 'h-64' : ''}>{children}</div>
    </section>
  )
}

export default Analysis
