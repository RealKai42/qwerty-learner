import type { ShareDays } from './days'
import { MIN_STREAK, formatTime, getFileName, toShareDays } from './days'
import { loadShareFonts } from './fonts'
import type { Card, CardData, CardStyle } from './layout'
import { CARD_WIDTH, layoutCard } from './layout'
import type { Assets } from './paint'
import { PICTURE_COUNT, SAVED_SCALE, loadAssets, measure, paintCard, toBlob } from './paint'
import { readPracticeDays } from '@/components/Donation/stats'
import { GHOST_BUTTON, ICON_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { BACKDROP_TRANSITION, DIALOG_TRANSITION } from '@/components/ui/transitions'
import atomWithSafeStorage from '@/store/atomWithSafeStorage'
import { recordShareAction } from '@/utils'
import { Dialog, Transition } from '@headlessui/react'
import dayjs from 'dayjs'
import { useAtom } from 'jotai'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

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

const THUMB_WIDTH = 57
/** How long the button says that the picture was copied, in milliseconds. */
const COPIED_TIME = 2000
const LARGE = '!h-9 !px-4'

const getNextPicture = (picture: number) => (picture % PICTURE_COUNT) + 1
const canCopy = () => typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function'

function Thumb({ card, assets }: { card: Card; assets: Assets }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!canvasRef.current) return
    paintCard(canvasRef.current, card, assets, (THUMB_WIDTH * Math.max(2, window.devicePixelRatio || 1)) / CARD_WIDTH)
  }, [card, assets])
  return <canvas ref={canvasRef} aria-hidden="true" className="block h-[76px] w-[57px] rounded-md" />
}

export default function ShareDialog({ isOpen, onClose, source, random }: ShareDialogProps) {
  const { t } = useTranslation()
  const primaryRef = useRef<HTMLButtonElement>(null)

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
  const [shown, setShown] = useState<{ url: string; blob: Blob; card: Card }>()
  const [hasFailed, setHasFailed] = useState(false)
  /** What to do as soon as the picture that the user chose is there. */
  const [queued, setQueued] = useState<'copy' | 'save'>()
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')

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

  const assets = loaded?.assets
  const cards = useMemo(
    () => data && Object.fromEntries(styles.map((each) => [each, layoutCard(each, data, isDark, measure)] as const)),
    [data, isDark, styles],
  )
  const card = cards?.[style]

  // The preview is the file that is saved, so the two cannot differ.
  useEffect(() => {
    if (!card || !assets) return
    let isCurrent = true
    const canvas = document.createElement('canvas')
    try {
      paintCard(canvas, card, assets, SAVED_SCALE)
    } catch {
      setHasFailed(true)
      return
    }
    toBlob(canvas).then(
      (blob) => {
        if (!isCurrent) return
        setCopyState('idle')
        setShown({ url: URL.createObjectURL(blob), blob, card })
      },
      () => isCurrent && setHasFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [card, assets])

  const shownUrl = shown?.url
  useEffect(() => {
    if (!shownUrl) return
    return () => URL.revokeObjectURL(shownUrl)
  }, [shownUrl])

  useEffect(() => {
    if (copyState !== 'copied') return
    const timer = window.setTimeout(() => setCopyState('idle'), COPIED_TIME)
    return () => window.clearTimeout(timer)
  }, [copyState])

  /** Whether the picture on show is the one that the user chose, or stays because the other did not load. */
  const isReady = shown !== undefined && shown.card === card && (shownPicture === picture || hasFailed)

  const copy = useCallback(async () => {
    if (!shown) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': shown.blob })])
      setCopyState('copied')
      recordShareAction('copy', style)
    } catch {
      setCopyState('failed')
    }
  }, [shown, style])

  const save = useCallback(async () => {
    if (!shown) return
    const { saveAs } = await import('file-saver')
    saveAs(shown.blob, getFileName(dayjs().format('YYYY-MM-DD'), source.name, source.part))
    recordShareAction('download', style)
  }, [shown, source, style])

  useEffect(() => {
    if (!queued || !isReady) return
    setQueued(undefined)
    if (queued === 'copy') copy()
    else save()
  }, [queued, isReady, copy, save])
  /** An early press waits, so that it never takes the picture before. The browsers want the copying in the click itself. */
  const press = (action: 'copy' | 'save') => {
    if (!isReady) return shown && setQueued(action)
    return action === 'copy' ? copy() : save()
  }

  const hasCopy = canCopy()
  // A disabled button cannot take the focus that the dialog opens with, so these only look and say that they wait.
  const waiting = shown ? '' : 'cursor-default opacity-40'

  return (
    <Transition.Root show={isOpen}>
      <Dialog as="div" className="relative z-50" onClose={onClose} initialFocus={primaryRef}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child as={Fragment} {...DIALOG_TRANSITION}>
              <Dialog.Panel className="relative w-full max-w-[520px] rounded-2xl bg-white px-9 pb-3 pt-8 shadow-2xl dark:bg-gray-800">
                <Dialog.Title className="sr-only">{t('share.title')}</Dialog.Title>
                <button
                  className={`absolute right-3 top-3 ${ICON_BUTTON}`}
                  type="button"
                  onClick={onClose}
                  aria-label={t('common.closeDialog')}
                  title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
                >
                  <IconX className="h-5 w-5" />
                </button>

                {/* In a low window, the picture gives way, so that the buttons stay on the screen. */}
                <div className="mx-auto flex aspect-[3/4] h-[min(400px,calc(100vh-17rem))] min-h-[240px] items-center justify-center overflow-hidden rounded-[10px] bg-gray-100 shadow-[0_8px_28px_rgba(20,18,50,0.14)] dark:bg-gray-700">
                  {shown ? (
                    <img
                      src={shown.url}
                      alt={t('share.picture', {
                        name: source.name,
                        wpm: source.wpm,
                        accuracy: source.accuracy,
                        time: formatTime(source.seconds),
                      })}
                      data-style={style}
                      // Only a wait that lasts is shown.
                      className={`h-full w-full transition-opacity ${isReady ? '' : 'opacity-50 delay-200'}`}
                    />
                  ) : hasFailed ? (
                    <p role="alert" className="px-6 text-center text-sm text-gray-600 dark:text-gray-300">
                      {t('share.failed')}
                    </p>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent motion-reduce:animate-none"
                    />
                  )}
                </div>

                <div role="group" aria-label={t('share.style')} className="mt-[22px] flex min-h-[100px] justify-center gap-3.5">
                  {cards &&
                    assets &&
                    styles.map((each) => (
                      <button
                        key={each}
                        type="button"
                        aria-pressed={each === style}
                        onClick={() => setStoredStyle(each)}
                        className={`group rounded-md text-[11.5px] leading-[18px] focus:outline-none ${
                          each === style ? 'font-medium text-gray-900 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'
                        }`}
                      >
                        <span
                          className={`mb-1.5 block rounded-md ring-offset-white transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-indigo-400 group-focus-visible:ring-offset-2 dark:ring-offset-gray-800 ${
                            each === style
                              ? 'ring-2 ring-indigo-500 ring-offset-2'
                              : 'ring-1 ring-gray-200 group-hover:ring-gray-300 dark:ring-gray-600 dark:group-hover:ring-gray-500'
                          }`}
                        >
                          <Thumb card={cards[each]} assets={assets} />
                        </span>
                        {t(`share.styles.${each}`)}
                      </button>
                    ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {hasCopy && (
                    <button
                      ref={primaryRef}
                      type="button"
                      className={`${PRIMARY_BUTTON} ${LARGE} ${waiting}`}
                      aria-disabled={!shown}
                      onClick={() => press('copy')}
                    >
                      {t(copyState === 'copied' ? 'share.copied' : 'share.copy')}
                    </button>
                  )}
                  <button
                    ref={hasCopy ? undefined : primaryRef}
                    type="button"
                    className={`${hasCopy ? OUTLINE_BUTTON : PRIMARY_BUTTON} ${LARGE} ${waiting}`}
                    aria-disabled={!shown}
                    onClick={() => press('save')}
                  >
                    {t('share.save')}
                  </button>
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
                </div>
                <p role="status" className="mt-2 min-h-[1.25rem] text-center text-[13px] text-gray-500 dark:text-gray-400">
                  {copyState === 'failed' ? t('share.copyFailed') : shown && hasFailed && t('share.otherFailed')}
                </p>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  )
}
