import { isOpenDarkModeAtom } from '@/store'
import { useAtom } from 'jotai'
import type { FC } from 'react'
import React from 'react'
import type { Activity } from 'react-activity-calendar'
import ActivityCalendar from 'react-activity-calendar'
import { useTranslation } from 'react-i18next'
import { Tooltip as ReactTooltip } from 'react-tooltip'
import 'react-tooltip/dist/react-tooltip.css'

interface HeatmapChartsProps {
  data: Activity[]
  unit: 'times' | 'words'
}

const HeatmapCharts: FC<HeatmapChartsProps> = ({ data, unit }) => {
  const { t } = useTranslation()
  const [isOpenDarkMode] = useAtom(isOpenDarkModeAtom)

  return (
    <div className="flex flex-col items-center justify-center">
      <ActivityCalendar
        fontSize={13}
        blockSize={12}
        blockRadius={3}
        blockMargin={4}
        style={{
          paddingLeft: 28,
          color: isOpenDarkMode ? '#d0d0d6' : '#4b4b54',
        }}
        colorScheme={isOpenDarkMode ? 'dark' : 'light'}
        data={data}
        theme={{
          light: ['#f3f3f5', '#4f46e5'],
          dark: ['#242427', '#818cf8'],
        }}
        renderBlock={(block, activity) =>
          React.cloneElement(block, {
            'data-tooltip-id': 'react-tooltip',
            'data-tooltip-html': t(`analysis.dayTooltip.${unit}`, { date: activity.date, count: activity.count }),
          })
        }
        showWeekdayLabels={true}
        labels={{
          months: t('analysis.months', { returnObjects: true }) as string[],
          weekdays: t('analysis.weekdays', { returnObjects: true }) as string[],
          totalCount: t(`analysis.yearTotal.${unit}`, { skipInterpolation: true }),
          legend: {
            less: t('analysis.less'),
            more: t('analysis.more'),
          },
        }}
      />
      <ReactTooltip id="react-tooltip" />
    </div>
  )
}

export default HeatmapCharts
