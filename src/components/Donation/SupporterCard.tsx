import styles from './index.module.css'
import type { PracticeStats } from './rules'
import gold from '@/assets/keycap-gold.svg'
import mint from '@/assets/keycap-mint.svg'
import dayjs from 'dayjs'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

type SupporterCardProps = {
  isGold: boolean
  /** The time of the donation. */
  date: number
  stats?: PracticeStats
}

/** A keepsake to save or share. It never shows the amount. It looks the same in the dark, because it is a picture. */
const SupporterCard = forwardRef<HTMLDivElement, SupporterCardProps>(({ isGold, date, stats }, ref) => {
  const { t } = useTranslation()
  return (
    <div
      ref={ref}
      className={`w-72 overflow-hidden rounded-2xl px-6 pb-5 pt-6 text-center text-gray-900 ${
        isGold ? 'bg-gradient-to-b from-amber-100 to-amber-50' : 'bg-gradient-to-b from-emerald-100 to-emerald-50'
      }`}
    >
      <img src={isGold ? gold : mint} alt="" className={`mx-auto h-24 w-24 ${styles.drop}`} />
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
SupporterCard.displayName = 'SupporterCard'

function Figure({ value, name }: { value: number; name: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-xs text-gray-600">{name}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
    </div>
  )
}

export default SupporterCard
