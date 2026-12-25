import PictureDialog, { LARGE } from './PictureDialog'
import type { ShareDays } from './days'
import { MIN_STREAK, formatTime, getFileName, toShareDays } from './days'
import { loadShareFonts } from './fonts'
import type { CardData, CardStyle } from './layout'
import { layoutCard } from './layout'
import type { Assets } from './paint'
import { PICTURE_COUNT, loadAssets, measure } from './paint'
import { readPracticeDays } from '@/components/Donation/stats'
import { GHOST_BUTTON } from '@/components/ui/styles'
import atomWithSafeStorage from '@/store/atomWithSafeStorage'
import dayjs from 'dayjs'
import { useAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

export type ShareSource = {
  /** The dictionary or the article, as the top line of the picture names it. */
  name: string
  /** The chapter, or what else of it was practiced. */
  part?: string
  wpm: number
  accuracy: number
  seconds: number
  /** What was typed, for the picture that shows the words. */
  words?: string[]
  /** How the article starts, for the picture that shows it. Only for a text that may be shown without more credit. */
  quote?: { lines: string[]; title: string; author: string }
}

type ShareDialogProps = {
  isOpen: boolean
  onClose: () => void
  source: ShareSource
  /** Two numbers below 1 that choose the illustration and the idiom, so that both stay while the result is on show. */
  random: { picture: number; idiom: number }
}

/** The style that the user chose last. */
const styleAtom = atomWithSafeStorage<CardStyle>('shareCardStyle', 'number')

const getNextPicture = (picture: number) => (picture % PICTURE_COUNT) + 1

export default function ShareDialog({ isOpen, onClose, source, random }: ShareDialogProps) {
  const { t } = useTranslation()

  const [storedStyle, setStoredStyle] = useAtom(styleAtom)
  const styles = useMemo<CardStyle[]>(
    () => ['number', 'idiom', 'days', ...(source.words?.length ? ['words' as const] : []), ...(source.quote ? ['quote' as const] : [])],
    [source],
  )
  const style = styles.includes(storedStyle) ? storedStyle : 'number'
  const [isDark, setIsDark] = useState(false)
  const [picture, setPicture] = useState(() => Math.min(PICTURE_COUNT, Math.floor(random.picture * PICTURE_COUNT) + 1))

  const [days, setDays] = useState<ShareDays>()
  const [loaded, setLoaded] = useState<{ picture: number; assets: Assets }>()
  const [hasFailed, setHasFailed] = useState(false)

  // The picture measures its texts, so nothing is laid out before the fonts are there.
  useEffect(() => {
    let isCurrent = true
    Promise.all([readPracticeDays().catch(() => new Set<string>()), loadShareFonts()]).then(([practiced]) => {
      if (isCurrent) setDays(toShareDays(practiced, dayjs().format('YYYY-MM-DD')))
    })
    return () => {
      isCurrent = false
    }
  }, [])

  useEffect(() => {
    let isCurrent = true
    loadAssets(picture).then(
      (assets) => {
        if (!isCurrent) return
        setHasFailed(false)
        setLoaded({ picture, assets })
        // The next one is there before the user asks for it.
        loadAssets(getNextPicture(picture)).catch(() => undefined)
      },
      () => isCurrent && setHasFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [picture])

  // Until another illustration is loaded, everything stays as it is.
  const shownPicture = loaded?.picture
  const data = useMemo<CardData | undefined>(() => {
    if (!days || shownPicture === undefined) return undefined
    const idioms = t('share.slogans', { returnObjects: true }) as { word: string; sentence: string }[]
    const count = (total: number) => total.toLocaleString('en-US')
    return {
      name: source.name,
      part: source.part,
      date: dayjs().format('YYYY.MM.DD'),
      wpm: source.wpm,
      accuracy: source.accuracy,
      time: formatTime(source.seconds),
      idiom: idioms[Math.min(idioms.length - 1, Math.floor(random.idiom * idioms.length))],
      picture: shownPicture,
      heading:
        days.streak >= MIN_STREAK
          ? t('share.card.streak', { total: count(days.streak) })
          : t('share.card.day', { total: count(days.total) }),
      recentDays: days.recentDays,
      weekday: days.weekday,
      words: source.words,
      quote: source.quote,
      labels: { accuracy: t('result.accuracy'), time: t('result.time'), article: t('share.card.article'), slogan: t('about.slogan') },
    }
  }, [days, shownPicture, random.idiom, source, t])

  const options = useMemo(
    () => (data ? styles.map((id) => ({ id, name: t(`share.styles.${id}`), card: layoutCard(id, data, isDark, measure) })) : []),
    [data, isDark, styles, t],
  )
  const getName = useCallback(() => getFileName(dayjs().format('YYYY-MM-DD'), source.name, source.part), [source])

  return (
    <PictureDialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('share.title')}
      groupLabel={t('share.style')}
      options={options}
      selected={style}
      onSelect={setStoredStyle}
      assets={loaded?.assets}
      alt={t('share.picture', {
        name: source.name,
        wpm: source.wpm,
        accuracy: source.accuracy,
        time: formatTime(source.seconds),
      })}
      getFileName={getName}
      trackedStyle={style}
      isWaiting={shownPicture !== picture && !hasFailed}
      hasFailed={hasFailed}
      failedNote={t('share.otherFailed')}
    >
      <button
        type="button"
        className={`${GHOST_BUTTON} ${LARGE} !px-2.5`}
        onClick={() => {
          setHasFailed(false)
          setPicture(getNextPicture)
        }}
      >
        {t('share.otherPicture')}
      </button>
      <button
        type="button"
        aria-pressed={isDark}
        className={`${GHOST_BUTTON} ${LARGE} !px-2.5 ${isDark ? '!text-indigo-600 dark:!text-indigo-300' : ''}`}
        onClick={() => setIsDark((current) => !current)}
      >
        {t('share.dark')}
      </button>
    </PictureDialog>
  )
}
