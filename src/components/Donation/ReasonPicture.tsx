import { townArt } from './art/dialog.js'
import styles from './index.module.css'
import type { Reason } from './reasons'
import type { PracticeStats } from './rules'
import { PROJECT_START } from '@/constants'
import { isOpenDarkModeAtom } from '@/store'
import dayjs from 'dayjs'
import { useAtomValue } from 'jotai'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

/** Moves the town out of the way of the receipt above it, or of the status below it, in units of the picture. */
const DROP: Record<Reason, number> = { receipt: 380, server: -80, light: 0 }

/** The first houses stand further down. This keeps the dark window in the part that a narrow window shows. */
const NEW_TOWN_DAYS = 5
const NEW_TOWN_DROP = -80

/** A narrow window shows only a part of the picture, so that the buttons fit too. Each reason needs another part. */
const FRAMES: Record<Reason | 'plain', { panel: string; art: string }> = {
  receipt: { panel: 'h-[206px]', art: '-top-[391px] h-[644px]' },
  server: { panel: 'h-[200px]', art: '-top-[118px] h-[644px]' },
  light: { panel: 'h-[206px]', art: '-top-[92px] h-[644px]' },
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
  const isDark = useAtomValue(isOpenDarkModeAtom)
  const label = t('donate.reasons.light.label')
  const isNewTown = stats.practiceDays < NEW_TOWN_DAYS
  const art = useMemo(
    () =>
      townArt(town, {
        night: isDark || isSpecial || reason === 'light',
        beacon: isSpecial,
        drop: reason === 'light' && isNewTown ? NEW_TOWN_DROP : reason ? DROP[reason] : 0,
        spot: reason === 'light' ? { label } : undefined,
      }),
    [town, isDark, isNewTown, isSpecial, reason, label],
  )
  const frame = FRAMES[reason ?? 'plain']
  return (
    <div className={`${styles.reason} relative overflow-hidden min-[850px]:h-full ${frame.panel}`}>
      <div
        aria-hidden
        className={`absolute inset-x-0 min-[850px]:top-0 min-[850px]:h-full [&>svg]:h-full [&>svg]:w-full ${frame.art}`}
        dangerouslySetInnerHTML={{ __html: art }}
      />
      {reason === 'receipt' && (
        <div className="absolute inset-x-0 top-0">
          <Receipt words={stats.words} />
        </div>
      )}
      {reason === 'server' && <ServerStatus />}
    </div>
  )
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-0.5 text-sm min-[850px]:space-y-1">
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
export function Receipt({ words, hasNote }: { words: number; hasNote?: boolean }) {
  const { t } = useTranslation()
  const text = (key: string) => t(`donate.reasons.receipt.${key}`, { words })
  return (
    <div className="mx-auto w-[264px] min-[850px]:w-[228px] [&:lang(en)]:w-[336px] min-[850px]:[&:lang(en)]:w-[228px]">
      <div className={`${styles.receipt} drop-shadow-[0_6px_10px_rgb(40_36_110/0.25)]`}>
        <div
          className={`${styles.paper} bg-white px-5 pb-4 pt-3 text-gray-900 ${
            hasNote ? 'min-[850px]:pb-5 min-[850px]:pt-4' : 'min-[850px]:py-6'
          }`}
        >
          <div className="flex items-baseline justify-between gap-3 whitespace-nowrap min-[850px]:block">
            <p className="text-[15px] font-semibold">Qwerty Learner</p>
            <p className="flex justify-between text-[13px] tabular-nums text-gray-500 min-[850px]:mt-0.5">
              <span>{text('about')}</span>
              <span className="hidden min-[850px]:inline [&:lang(en)]:hidden">{dayjs().format('YYYY.MM.DD')}</span>
            </p>
          </div>
          <div className="mt-2 border-y border-dashed border-gray-300 py-2 min-[850px]:mt-2.5 min-[850px]:py-2.5">
            <Rows
              rows={[
                [text('words'), text('free')],
                [text('membership'), text('free')],
                [text('ads'), text('noAds')],
                [text('server'), text('developer')],
              ]}
            />
          </div>
          <p className="mt-2 flex items-baseline justify-between min-[850px]:mt-2.5">
            <span className="text-sm font-medium">{text('total')}</span>
            <span className="text-[26px] font-semibold tabular-nums leading-none">{text('free')}</span>
          </p>
          {hasNote && <p className="mt-2 hidden text-[13px] leading-5 text-gray-600 min-[850px]:block">{text('note')}</p>}
        </div>
      </div>
    </div>
  )
}

export const RunningDot = () => <span aria-hidden className={`${styles.running} h-2.5 w-2.5 shrink-0 rounded-full bg-[#2EA66F]`} />

/** Who keeps the site running. */
function ServerStatus() {
  const { t } = useTranslation()
  const text = (key: string) => t(`donate.reasons.server.${key}`, { days: dayjs().diff(PROJECT_START, 'day') })
  return (
    <div className="absolute inset-x-5 bottom-4 rounded-2xl bg-white px-4 py-3 text-gray-900 shadow-[0_10px_24px_rgb(40_36_110/0.25)] min-[850px]:bottom-5 min-[850px]:py-4">
      <p className="mb-2 flex items-center gap-2.5 text-[15px] font-semibold tabular-nums min-[850px]:mb-3">
        <RunningDot />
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
