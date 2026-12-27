import Receipt from './Receipt'
import { townArt } from './art/dialog.js'
import styles from './index.module.css'
import type { Reason } from './reasons'
import type { PracticeStats } from './rules'
import { PROJECT_START } from '@/constants'
import { isOpenDarkModeAtom } from '@/store'
import { Dialog } from '@headlessui/react'
import dayjs from 'dayjs'
import { useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { Fragment, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Moves the town down, away from what stands above it, in units of the picture. */
const DROP: Record<Reason | 'plain', number> = { receipt: 545, server: 425, light: 390, plain: 390 }
/** The first houses stand further down. */
const NEW_TOWN_DAYS = 5
const NEW_TOWN_LIFT = 80
const NEW_TOWN_LABEL_RISE = 1.7
/** Puts the second house of a new town out of view rather than cutting it off at the roof. */
const NEW_TOWN_DROP = 50
/** The lighthouse is at the front of the town, so the town has to come up, behind the receipt or in place of the moon. */
const LIGHTHOUSE_LIFT = 150
/** The name of a dictionary takes up to three lines. */
const NAME_DROP = 75
/** No stars behind the words. */
const TEXT_AREA: [number, number] = [660, 500]
/** In a narrow window the picture is a strip above the text, which starts just above the town. */
const STRIP_SCALE = 0.575
/** The height of the picture there. */
const STRIP_ART = 644
/** The height of the strip. The receipt and the label need more of it. */
const STRIP: Record<Reason | 'plain', number> = { receipt: 214, server: 116, light: 148, plain: 116 }

type StoryProps = {
  title: string
  /** The name of a dictionary can be long, and has characters that the font of the titles lacks. */
  hasName: boolean
  /** None for supporters. */
  reason?: Reason
  supportedDays: number
  stats: PracticeStats
  town: object
  /** An amount with the lighthouse is chosen. */
  isSpecial: boolean
  /** Only the title. */
  isShort: boolean
}

type StoryArtOptions = Pick<StoryProps, 'hasName' | 'reason' | 'stats' | 'town' | 'isSpecial'> & {
  /** The picture stands behind the words, and is not a strip above them. */
  isWide: boolean
}

/** The town, moved so that what belongs to the reason is in view. */
export function useStoryArt({ hasName, reason, stats, town, isSpecial, isWide }: StoryArtOptions) {
  const { t } = useTranslation()
  const isDark = useAtomValue(isOpenDarkModeAtom)
  const isNight = isDark || isSpecial || reason === 'light'
  const label = t('donate.reasons.light.label')
  const isNewTown = stats.practiceDays < NEW_TOWN_DAYS
  const showsLighthouse = isSpecial && (hasName || reason === 'receipt')
  // One lift is enough: with both, the label would reach the words.
  const newTownDrop = reason === 'light' && !showsLighthouse ? -NEW_TOWN_LIFT : NEW_TOWN_DROP
  const drop = DROP[reason ?? 'plain'] + (isNewTown ? newTownDrop : 0) + (hasName ? NAME_DROP : 0) - (showsLighthouse ? LIGHTHOUSE_LIFT : 0)
  const stripTop = 330 + drop + (isNewTown ? 110 : 0) - (reason === 'light' ? 125 : 0)
  const art = useMemo(
    () =>
      townArt(town, {
        night: isNight,
        beacon: isSpecial,
        drop,
        clear: TEXT_AREA,
        moon: !(isSpecial && hasName),
        spot: reason === 'light' ? { label, rise: isNewTown && isWide ? NEW_TOWN_LABEL_RISE : 0 } : undefined,
      }),
    [town, isNight, isSpecial, hasName, drop, isNewTown, isWide, reason, label],
  )
  const strip = STRIP[reason ?? 'plain']
  return { art, isNight, strip, top: -Math.round(Math.min(stripTop * STRIP_SCALE, STRIP_ART - strip)) }
}

/** What the user has done, and why the project needs donations, told in front of the town. */
export default function Story({ title, hasName, reason, supportedDays, stats, town, isSpecial, isShort }: StoryProps) {
  // The strip has no room for a label that stands higher.
  const [isWide] = useState(() => window.matchMedia('(min-width: 850px)').matches)
  const { art, isNight, strip, top } = useStoryArt({ hasName, reason, stats, town, isSpecial, isWide })
  const hasReceipt = reason === 'receipt'
  return (
    <div
      className={`${styles.reason} relative flex flex-col overflow-hidden min-[850px]:h-full`}
      style={{ '--strip': `${strip}px` } as CSSProperties}
    >
      <div
        aria-hidden
        className={`absolute inset-x-0 top-0 h-[var(--strip)] overflow-hidden min-[850px]:h-full`}
        style={{ '--top': `${top}px` } as CSSProperties}
      >
        <div
          className="absolute inset-x-0 top-[var(--top)] h-[644px] min-[850px]:top-0 min-[850px]:h-full [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: art }}
        />
      </div>

      <div
        className={`relative flex h-[var(--strip)] shrink-0 flex-col justify-end min-[850px]:order-2 min-[850px]:h-auto min-[850px]:px-8 ${
          hasReceipt ? '' : 'px-5 pb-3 min-[480px]:px-8 min-[850px]:pb-0'
        }`}
      >
        {hasReceipt && (
          <div className="h-full overflow-hidden min-[850px]:mt-4 min-[850px]:h-auto min-[850px]:rounded-t-md min-[850px]:border-t-[5px] min-[850px]:border-[#4a4caa] min-[850px]:px-3 min-[850px]:pb-4">
            <Receipt words={stats.words} />
          </div>
        )}
        {reason === 'server' && <RunningDays className="min-[850px]:mt-4" />}
      </div>

      <div
        className={`relative px-5 pt-5 min-[480px]:px-8 min-[850px]:order-1 min-[850px]:pt-9 ${
          isNight ? 'min-[850px]:text-white' : 'min-[850px]:text-gray-900'
        }`}
      >
        <StoryTitle
          title={title}
          className={`text-2xl ${
            hasName ? 'line-clamp-3' : `min-[850px]:text-[30px] min-[850px]:[&:lang(en)]:text-[26px] ${styles.title}`
          }`}
        />
        {!isShort && (
          <p
            className={`mt-2 whitespace-pre-line text-[15px] leading-[1.7] text-gray-600 dark:text-gray-300 min-[850px]:mt-3 ${
              isNight ? 'min-[850px]:text-white/80' : 'min-[850px]:text-[#3d3c66]'
            } ${hasReceipt ? 'min-[850px]:hidden' : ''}`}
          >
            <ReasonWords reason={reason} supportedDays={supportedDays} />
          </p>
        )}
      </div>
    </div>
  )
}

type StoryTitleProps = { title: string; className: string }

export function StoryTitle({ title, className }: StoryTitleProps) {
  return (
    <Dialog.Title
      // Chinese only breaks after a comma or a space. WebKit does not break after the comma by itself.
      className={`break-keep font-semibold leading-[1.35] [overflow-wrap:anywhere] [text-wrap:balance] ${className}`}
    >
      {title.split('，').map((part, index) => (
        <Fragment key={index}>
          {index > 0 && '，'}
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </Dialog.Title>
  )
}

/** The server has been running all this time. */
export function RunningDays({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <p
      className={`flex items-center gap-2.5 self-start whitespace-nowrap rounded-full bg-white py-1.5 pl-3.5 pr-4 text-sm font-medium tabular-nums text-gray-900 ${className}`}
    >
      <span aria-hidden className={`${styles.running} h-2.5 w-2.5 shrink-0 rounded-full bg-[#2EA66F]`} />
      {t('donate.reasons.server.running', { days: dayjs().diff(PROJECT_START, 'day') })}
    </p>
  )
}

/** The first sentence is the one that everybody should see. */
export function ReasonWords({ reason, supportedDays }: { reason?: Reason; supportedDays: number }) {
  const { t } = useTranslation()
  const today = !reason && supportedDays < 1 ? 'Today' : ''
  const texts = `donate.reasons.${reason ?? 'again'}`
  return (
    <>
      <strong className="block font-semibold">
        {t(reason ? 'donate.reasons.lead' : `${texts}.title${today}`, { days: supportedDays })}
      </strong>
      {t(`${texts}.detail${today}`)}
    </>
  )
}
