import { townArt } from './art/dialog.js'
import styles from './index.module.css'
import type { Reason } from './reasons'
import type { PracticeStats } from './rules'
import dayjs from 'dayjs'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

const PROJECT_START = '2021-01-21'
/** Room for the receipt above the town, in units of the picture. */
const RECEIPT_ROOM = 380

/** In a narrow window only a part of the picture shows. Each reason needs another part. */
const FRAMES: Record<Reason | 'plain', { panel: string; art: string }> = {
  receipt: { panel: 'h-[300px]', art: '-top-[344px] h-[644px]' },
  server: { panel: 'h-[270px]', art: '-top-[110px] h-[644px]' },
  light: { panel: 'h-[230px]', art: '-top-[92px] h-[644px]' },
  plain: { panel: 'h-24', art: 'top-0 h-full' },
}

type ReasonPictureProps = {
  /** None for supporters. They only see the town. */
  reason?: Reason
  stats: PracticeStats
  town: object
  /** An amount with the lighthouse is chosen. */
  isSpecial: boolean
}

export default function ReasonPicture({ reason, stats, town, isSpecial }: ReasonPictureProps) {
  const { t } = useTranslation()
  const label = t('donate.reasons.light.label')
  const art = useMemo(
    () =>
      townArt(town, {
        night: isSpecial || reason === 'light',
        beacon: isSpecial,
        drop: reason === 'receipt' ? RECEIPT_ROOM : 0,
        spot: reason === 'light' ? { label } : undefined,
      }),
    [town, isSpecial, reason, label],
  )
  const frame = FRAMES[reason ?? 'plain']
  return (
    <div className={`${styles.reason} relative overflow-hidden min-[850px]:h-full ${frame.panel}`}>
      <div
        aria-hidden
        className={`absolute inset-x-0 min-[850px]:top-0 min-[850px]:h-full [&>svg]:h-full [&>svg]:w-full ${frame.art}`}
        dangerouslySetInnerHTML={{ __html: art }}
      />
      {reason === 'receipt' && <Receipt words={stats.words} />}
      {reason === 'server' && <ServerStatus />}
    </div>
  )
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-3 whitespace-nowrap tabular-nums">
          <dt className="text-gray-600">{name}</dt>
          <dd className="font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** What the practice has cost this person. */
function Receipt({ words }: { words: number }) {
  const { t } = useTranslation()
  const text = (key: string) => t(`donate.reasons.receipt.${key}`, { words })
  return (
    <div className="absolute left-1/2 top-0 w-[228px] -translate-x-1/2">
      <div className={`${styles.receipt} drop-shadow-[0_6px_10px_rgb(40_36_110/0.25)]`}>
        <div className={`${styles.paper} bg-white px-5 pb-6 pt-6 text-gray-900`}>
          <p className="text-[15px] font-semibold">Qwerty Learner</p>
          <p className="mt-0.5 flex justify-between whitespace-nowrap text-[13px] tabular-nums text-gray-500">
            <span>{text('about')}</span>
            <span className="[&:lang(en)]:hidden">{dayjs().format('YYYY.MM.DD')}</span>
          </p>
          <div className="mt-3 border-y border-dashed border-gray-300 py-3">
            <Rows
              rows={[
                [text('words'), text('free')],
                [text('membership'), text('free')],
                [text('ads'), text('noAds')],
                [text('server'), text('developer')],
              ]}
            />
          </div>
          <p className="mt-2.5 flex items-baseline justify-between">
            <span className="text-sm font-medium">{text('total')}</span>
            <span className="text-[26px] font-semibold tabular-nums leading-none">{text('free')}</span>
          </p>
        </div>
      </div>
    </div>
  )
}

/** Who keeps the site running. */
function ServerStatus() {
  const { t } = useTranslation()
  const text = (key: string) => t(`donate.reasons.server.${key}`, { days: dayjs().diff(PROJECT_START, 'day') })
  return (
    <div className="absolute inset-x-5 bottom-5 rounded-2xl bg-white p-4 text-gray-900 shadow-[0_10px_24px_rgb(40_36_110/0.25)]">
      <p className="mb-3 flex items-center gap-2.5 text-[15px] font-semibold tabular-nums">
        <span aria-hidden className={`${styles.running} h-2.5 w-2.5 rounded-full bg-[#2EA66F]`} />
        {text('running')}
      </p>
      <Rows
        rows={[
          [text('server'), text('developer')],
          [text('upkeep'), text('spareTime')],
          [text('income'), text('none')],
        ]}
      />
    </div>
  )
}
