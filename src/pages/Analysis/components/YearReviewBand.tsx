import { YEAR_COLORS, getPosterGround, getYearCells } from '../share/posters'
import type { Stats } from '../stats/collect'
import { getDayLevel } from '../stats/levels'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsPhone } from '@/hooks/useIsPhone'
import { YearReviewPage } from '@/pages'
import { MIN_REVIEW_DAYS, REVIEW_PATH, REVIEW_YEAR, YEAR_END, YEAR_START, isReviewTime } from '@/utils/yearReview'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

/** The way to the review of the year, for the days around New Year. The year is made of its days, as on the last picture. */
export default function YearReviewBand({ days }: Pick<Stats, 'days'>) {
  const { t } = useTranslation()
  const [isTime] = useState(() => isReviewTime(new Date()))
  const nextPageState = useNextPageState()
  const ofYear = useMemo(() => Array.from(days.keys()).filter((day) => day >= YEAR_START && day <= YEAR_END), [days])
  const isPhone = useIsPhone()
  if (isPhone || !isTime || ofYear.length < MIN_REVIEW_DAYS) return null

  return (
    <div className="pb-7 pt-6">
      <Link
        to={REVIEW_PATH}
        state={nextPageState}
        onPointerEnter={() => YearReviewPage.preload().catch(() => undefined)}
        style={{ backgroundColor: getPosterGround('year') }}
        className="flex items-center gap-7 rounded-xl py-5 pl-7 pr-6 text-[#fff6e6] transition-[filter] hover:brightness-95 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900"
      >
        <svg viewBox="0 0 38 15" className="h-[58px] shrink-0" aria-hidden="true">
          {getYearCells().map(([x, y], index) => (
            <rect
              key={index}
              x={x}
              y={y}
              width=".84"
              height=".84"
              rx=".2"
              fill={YEAR_COLORS[getDayLevel(days.get(YEAR_START + index)?.letters ?? 0)]}
            />
          ))}
        </svg>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">{t('yearReview.yours', { year: REVIEW_YEAR })}</span>
          <span className="mt-0.5 block text-sm text-[#ffe3d3]">{t('yearReview.until')}</span>
        </span>
        <span className="flex h-9 shrink-0 items-center rounded-md bg-[#fff6e6] px-4 text-sm font-medium text-[#8f1d0c]">
          {t('yearReview.open')}
        </span>
      </Link>
    </div>
  )
}
