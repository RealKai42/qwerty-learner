import { DonationDialog, donationDialogAtom } from '@/components/Donation'
import { getFileName } from '@/components/ShareCard/days'
import { loadShareFonts } from '@/components/ShareCard/fonts'
import type { Assets } from '@/components/ShareCard/paint'
import { loadLogo, measure } from '@/components/ShareCard/paint'
import { usePicture } from '@/components/ShareCard/usePicture'
import Tooltip from '@/components/Tooltip'
import { Button } from '@/components/ui/button'
import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'
import { useStableCallback } from '@/hooks/useStableCallback'
import { seenReviewAtom } from '@/hooks/useYearReview'
import { useStats } from '@/pages/Analysis/hooks/useStats'
import { getYearPosters } from '@/pages/Analysis/share/getYearPosters'
import type { Poster } from '@/pages/Analysis/share/posters'
import { getPosterColors, layoutPoster } from '@/pages/Analysis/share/posters'
import { recordShareAction } from '@/utils'
import { goBack } from '@/utils/goBack'
import { isDialogOpen, isKeyForControl } from '@/utils/hotkeys'
import { toDay } from '@/utils/review/schedule'
import { MIN_REVIEW_DAYS, REVIEW_YEAR, getReviewDay, isReviewTime } from '@/utils/yearReview'
import { useSetAtom } from 'jotai'
import type { CSSProperties, MouseEvent } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import IconX from '~icons/tabler/x'

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ' ': 1, Enter: 1 }

const BUTTON =
  'flex h-10 min-w-24 items-center justify-center whitespace-nowrap rounded-lg px-5 text-sm transition-opacity focus:outline-hidden focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2 focus-visible:ring-offset-transparent'
const QUIET = `${BUTTON} bg-(--quiet) enabled:hover:opacity-80 disabled:opacity-40`
const LOUD = `${BUTTON} bg-(--ink) font-medium text-(--ground) hover:opacity-90`

/** A click must not leave the focus on its button, which would take the next Space or Enter from the pictures. */
const act = (action: () => void) => (event: MouseEvent<HTMLElement>) => {
  if (event.detail > 0) event.currentTarget.blur()
  action()
}

/** Back to where the review was opened: the practice or the statistics. */
function useClose() {
  const navigate = useNavigate()
  const backToPractice = useBackToPractice()
  // The links to it have a state, and an address that was typed in has none.
  const isFromLink = useLocation().state !== null
  return useCallback(() => (isFromLink ? goBack(navigate, 1) : backToPractice()), [isFromLink, navigate, backToPractice])
}

/** The pictures of the year one after the other, each on a ground of its own colour. */
export default function YearReview() {
  const { t, i18n } = useTranslation()
  const [now] = useState(() => new Date())
  const isTime = isReviewTime(now)
  const stats = useStats(REVIEW_YEAR)
  const [assets, setAssets] = useState<Assets>()
  const [hasFailed, setHasFailed] = useState(false)
  const close = useClose()
  useLeaveOnEscape(close)
  useDocumentTitle(t('yearReview.title', { year: REVIEW_YEAR }))

  // The pictures measure their texts, so nothing is laid out before the fonts are there.
  useEffect(() => {
    let isCurrent = true
    Promise.all([loadLogo(), loadShareFonts()]).then(
      ([assets]) => isCurrent && setAssets(assets),
      () => isCurrent && setHasFailed(true),
    )
    return () => {
      isCurrent = false
    }
  }, [])

  const hasEnoughDays = !!stats && stats.days.size >= MIN_REVIEW_DAYS
  const posters = useMemo(
    () => (stats && hasEnoughDays ? getYearPosters(stats, toDay(now), t, i18n.language) : undefined),
    [stats, hasEnoughDays, now, t, i18n.language],
  )

  if (!isTime || (stats && !hasEnoughDays)) return <Navigate to="/analysis" replace />
  if (posters && assets) return <Pictures posters={posters} assets={assets} now={now} onClose={close} />
  return (
    <main className="flex h-screen flex-col items-center justify-center gap-5 text-secondary-foreground">
      {stats === null || hasFailed ? (
        <>
          <p role="alert">{t(stats === null ? 'errorBook.loadFailed' : 'share.failed')}</p>
          <Button type="button" variant="outline" onClick={close}>
            {t('common.close')}
          </Button>
        </>
      ) : (
        <p role="status" className="animate-[fadeIn_0.2s_0.3s_both] text-sm">
          {t('analysis.loading')}
        </p>
      )}
    </main>
  )
}

function Pictures({ posters, assets, now, onClose }: { posters: Poster[]; assets: Assets; now: Date; onClose: () => void }) {
  const { t } = useTranslation()
  const setSeenReview = useSetAtom(seenReviewAtom)
  const setDonationDialog = useSetAtom(donationDialogAtom)
  const [index, setIndex] = useState(0)
  const poster = posters[index]
  const isLast = index === posters.length - 1

  useEffect(() => {
    setSeenReview(REVIEW_YEAR)
    recordShareAction('open', 'year')
  }, [setSeenReview])

  const cards = useMemo(() => {
    const date = new Date(getReviewDay(toDay(now)) * 86_400_000).toISOString().slice(0, 10).replace(/-/g, '.')
    return posters.map((poster) => layoutPoster(poster, { date, slogan: t('about.slogan') }, measure))
  }, [posters, now, t])

  const name = t(poster.kind === 'year' ? 'yearReview.summary.name' : `analysis.share.names.${poster.kind}`)
  const getName = useCallback(() => getFileName(`${REVIEW_YEAR}`, t('yearReview.fileName', { name })), [t, name])
  const { shown, hasPaintFailed, copyState, hasCopy, press } = usePicture({
    card: cards[index],
    assets,
    getFileName: getName,
    trackedStyle: `year-${poster.kind}`,
  })

  const go = (step: number) => setIndex((old) => Math.max(0, Math.min(posters.length - 1, old + step)))
  const onKeyDown = useStableCallback((event: KeyboardEvent) => {
    const step = STEPS[event.key]
    if (!step || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    if (isDialogOpen() || isKeyForControl(event)) return
    event.preventDefault()
    go(step)
  })
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKeyDown])

  // The ground changes together with the picture, which takes a moment to be painted.
  const shownIndex = shown ? cards.indexOf(shown.card) : -1
  const { background, ink, sub } = getPosterColors(posters[shownIndex] ?? poster)
  const style = { background, color: ink, '--ground': background, '--ink': ink, '--quiet': `${ink}1f` } as CSSProperties

  return (
    <>
      <main
        aria-label={t('yearReview.title', { year: REVIEW_YEAR })}
        className="relative flex h-screen min-h-[400px] flex-col items-center overflow-hidden transition-colors duration-300 motion-reduce:transition-none"
        style={style}
      >
        <div aria-hidden="true" className="mt-7 flex w-[360px] shrink-0 gap-1.5">
          {posters.map(({ kind }, i) => (
            <span
              key={kind}
              className={`h-[3px] flex-1 rounded-full bg-current transition-opacity ${i <= index ? 'opacity-90' : 'opacity-20'}`}
            />
          ))}
        </div>
        <Tooltip content={t('common.close')} hotkey="esc" placement="bottom" className="absolute top-4 right-5">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-(--quiet) focus:outline-hidden focus-visible:ring-2 focus-visible:ring-current"
          >
            <IconX className="h-5 w-5" />
          </button>
        </Tooltip>

        <div className="flex min-h-0 w-full flex-1 items-center justify-center py-2">
          {shown && (
            <img
              key={shown.url}
              src={shown.url}
              alt={t('analysis.share.picture', { text: posters[shownIndex]?.summary ?? '' })}
              data-style={posters[shownIndex]?.kind}
              className="aspect-3/4 h-full max-h-[660px] animate-[fadeIn_0.3s_ease-out] motion-reduce:animate-none"
            />
          )}
          {!shown && hasPaintFailed && <p role="alert">{t('share.failed')}</p>}
        </div>

        <p className="min-h-5 shrink-0 px-4 text-center text-[13px] leading-5" style={{ color: sub }}>
          {copyState === 'failed' ? <span role="alert">{t('share.copyFailed')}</span> : (index === 0 || isLast) && t('yearReview.basis')}
          {isLast && copyState !== 'failed' && (
            <>
              <span aria-hidden="true" className="mx-2.5">
                ·
              </span>
              {t('yearReview.support')}
              <button
                type="button"
                onClick={act(() => setDonationDialog({ source: 'yearReview' }))}
                className="rounded-sm underline underline-offset-4 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-current"
                style={{ color: ink }}
              >
                {t('yearReview.supportLink')}
              </button>
            </>
          )}
        </p>
        <div className="mt-3 mb-7 flex shrink-0 gap-2.5">
          {/* The buttons stay in their places, so that a click after the other goes through all pictures. */}
          <button type="button" className={QUIET} disabled={index === 0} onClick={act(() => go(-1))}>
            {t('yearReview.previous')}
          </button>
          {(!isLast || hasCopy) && (
            <button type="button" className={QUIET} onClick={act(() => press('save'))}>
              {t('share.save')}
            </button>
          )}
          {!isLast ? (
            <button key="next" type="button" className={LOUD} onClick={act(() => go(1))}>
              {t('yearReview.next')}
            </button>
          ) : (
            <button key="share" type="button" className={LOUD} onClick={act(() => press(hasCopy ? 'copy' : 'save'))}>
              {t(!hasCopy ? 'share.save' : copyState === 'copied' ? 'share.copied' : 'share.copy')}
            </button>
          )}
        </div>
        <p role="status" className="sr-only">
          {t('yearReview.position', { index: index + 1, total: posters.length })}
        </p>
      </main>
      <DonationDialog />
    </>
  )
}
