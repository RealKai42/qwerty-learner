import type { Keepsake, KeepsakeDesign } from './keepsake'
import type { PracticeStats } from './rules'
import logo from '@/assets/logo.svg'
import dayjs from 'dayjs'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

export type KeepsakeCardProps = Keepsake & {
  /** 'special' is for donations from 50 yuan. */
  edition: 'standard' | 'special'
  /** The time of the donation. */
  date: number
  /** Missing until the records are read. */
  stats?: PracticeStats
}

const PLACEHOLDER_COLORS: Record<KeepsakeDesign, string> = { town: 'bg-indigo-100', word: 'bg-amber-100', cat: 'bg-sky-100' }

/**
 * The picture that thanks for a donation. The dialog saves this element as a PNG.
 * It never shows the amount, and it looks the same in the dark, because it is a picture.
 * This is a plain placeholder. The final design replaces the content and keeps the props and the ref.
 */
const KeepsakeCard = forwardRef<HTMLDivElement, KeepsakeCardProps>(({ design, seed, edition, date, stats }, ref) => {
  const { t } = useTranslation()
  return (
    <div
      ref={ref}
      data-design={design}
      data-seed={seed}
      data-edition={edition}
      className={`w-72 rounded-2xl px-6 pb-5 pt-6 text-center text-gray-900 ${PLACEHOLDER_COLORS[design]}`}
    >
      <img src={logo} alt="" className="mx-auto h-16 w-16" />
      <p className="mt-3 text-lg font-semibold">{t('donate.supporter')}</p>
      <p className="mt-0.5 text-xs text-gray-600">{dayjs(date).format('YYYY.MM.DD')}</p>
      {stats && stats.words > 0 && (
        <dl className="mt-4 flex justify-center gap-8">
          <Figure value={stats.practiceDays} name={t('donate.card.days')} />
          <Figure value={stats.words} name={t('donate.card.words')} />
        </dl>
      )}
      <p className="mt-4 text-[11px] text-gray-500">Qwerty Learner · qwerty.kaiyi.cool</p>
    </div>
  )
})
KeepsakeCard.displayName = 'KeepsakeCard'

function Figure({ value, name }: { value: number; name: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-gray-600">{name}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
    </div>
  )
}

export default KeepsakeCard
