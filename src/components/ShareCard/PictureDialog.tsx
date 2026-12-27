import type { Card } from './layout'
import { CARD_WIDTH } from './layout'
import type { Assets } from './paint'
import { paintCard } from './paint'
import { canSharePicture, usePicture } from './usePicture'
import { PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { useCloseOnBack } from '@/hooks/useCloseOnBack'
import { useIsPhone } from '@/hooks/useIsPhone'
import { isIPhone } from '@/utils/savePicture'
import type { KeyboardEvent, ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** One of the pictures to choose from, with the name below its small copy. */
export type PictureOption<T extends string> = { id: T; name: string; card: Card }

type PictureDialogProps<T extends string> = {
  isOpen: boolean
  onClose: () => void
  title: string
  /** Names the small pictures for screen readers. */
  groupLabel: string
  /** Empty while something is still loading. */
  options: PictureOption<T>[]
  selected: T
  onSelect: (id: T) => void
  assets?: Assets
  /** The text for those who do not see the picture. */
  alt: string
  getFileName: () => string
  /** What the statistics of the site call the picture. */
  trackedStyle: string
  /** The user chose something that is still loading. The picture on show is an older one. */
  isWaiting?: boolean
  /** Something did not load. */
  hasFailed?: boolean
  /** Shown when something did not load, but an older picture is there. */
  failedNote?: string
  /** More buttons beside the ones to copy and to save. */
  children?: ReactNode
}

const THUMB_WIDTH = 57
const HELP = { again: 'phone.shareAgain', press: 'phone.pressImageInstead' }

function Thumb({ card, assets }: { card: Card; assets: Assets }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!canvasRef.current) return
    paintCard(canvasRef.current, card, assets, (THUMB_WIDTH * Math.max(2, window.devicePixelRatio || 1)) / CARD_WIDTH)
  }, [card, assets])
  return <canvas ref={canvasRef} aria-hidden="true" className="block h-[76px] w-[57px] rounded-md" />
}

/** Shows a share picture, lets the user choose another one, and copies or saves it. */
export default function PictureDialog<T extends string>({
  isOpen,
  onClose,
  title,
  groupLabel,
  options,
  selected,
  onSelect,
  assets,
  alt,
  getFileName,
  trackedStyle,
  isWaiting = false,
  hasFailed = false,
  failedNote,
  children,
}: PictureDialogProps<T>) {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  useCloseOnBack(isPhone && isOpen, onClose)
  const [canShare] = useState(canSharePicture)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const groupRef = useRef<HTMLDivElement>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)

  const card = options.find(({ id }) => id === selected)?.card
  const { shown, isReady, isQueued, hasPaintFailed, copyState, help, hasCopy, press } = usePicture({
    card,
    assets,
    getFileName,
    trackedStyle,
    isWaiting,
    isPhone,
  })

  useEffect(() => {
    if (help) statusRef.current?.scrollIntoView({ block: 'nearest' })
  }, [help])

  // With many pictures, the chosen one can be outside of the row.
  const hasOptions = options.length > 0 && !!assets
  useEffect(() => {
    const row = groupRef.current
    const button = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row || !button) return
    row.scrollLeft = button.offsetLeft + button.offsetWidth / 2 - row.clientWidth / 2
  }, [selected, hasOptions])

  /** The arrows go through the pictures from everywhere in the dialog. */
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (step === 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const next = options[options.findIndex(({ id }) => id === selected) + step]
    if (!next) return
    event.preventDefault()
    onSelect(next.id)
    // A focus that stays on the old picture would be out of step with the choice.
    const buttons = groupRef.current?.querySelectorAll('button')
    if (groupRef.current?.contains(document.activeElement)) buttons?.[options.indexOf(next)]?.focus({ preventScroll: true })
  }

  const savesByShare = canShare && isIPhone
  const hasNoPicture = !shown && (hasFailed || hasPaintFailed)
  // A disabled button cannot take the focus that the dialog opens with, so these only look and say that they wait.
  // On a phone, they already take a tap, which counts as soon as the picture is there.
  const isWaitingForPicture = isPhone ? hasNoPicture : !shown
  const waiting = isWaitingForPicture ? 'cursor-default opacity-40' : ''

  return (
    <Dialog open={isOpen} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="max-w-[520px] rounded-2xl px-9 pt-8 pb-3 phone:px-gutter phone:pt-12 low:phone:flex low:phone:max-w-[640px] low:phone:items-center low:phone:gap-6 low:phone:py-4"
        initialFocus={isPhone ? 'window' : primaryRef}
        closeClassName="phone:z-10"
        closeLabel={t('common.closeDialog')}
        onKeyDown={onKeyDown}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {/* In a low window, the picture gives way, so that the buttons stay on the screen. */}
        <div className="mx-auto flex aspect-3/4 h-[min(400px,calc(100vh-17rem))] min-h-[240px] items-center justify-center overflow-hidden rounded-[10px] bg-muted shadow-[0_8px_28px_rgba(20,18,50,0.14)] phone:h-[min(400px,calc(100dvh-23rem))] phone:min-h-[190px] low:phone:mx-0 low:phone:h-[calc(100dvh-4rem)] low:phone:min-h-0 low:phone:shrink-0">
          {shown ? (
            <img
              src={shown.url}
              alt={alt}
              data-style={selected}
              // Only a wait that lasts is shown.
              className={`h-full w-full transition-opacity ${isReady ? '' : 'opacity-50 delay-200'}`}
            />
          ) : hasNoPicture ? (
            <p role="alert" className="px-6 text-center text-sm text-secondary-foreground">
              {t('share.failed')}
            </p>
          ) : (
            <span
              aria-hidden="true"
              className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent motion-reduce:animate-none"
            />
          )}
        </div>

        <div className="low:phone:min-w-0 low:phone:flex-1 low:phone:pt-6 tight:phone:pt-0">
          {/* As many as fit stand in the middle. More of them go from edge to edge, and scroll. */}
          <div
            ref={groupRef}
            role="group"
            aria-label={groupLabel}
            className="relative -mx-9 mt-[18px] -mb-1 flex min-h-[108px] scrollbar-none gap-3.5 overflow-x-auto px-9 pt-1 pb-1 phone:-mx-gutter phone:px-gutter low:phone:mx-0 low:phone:mt-0 low:phone:gap-2 low:phone:px-1 tight:phone:mr-10 tight:phone:gap-1.5 [&::-webkit-scrollbar]:hidden"
          >
            {assets &&
              options.map(({ id, name, card }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={id === selected}
                  onClick={() => onSelect(id)}
                  className={`group shrink-0 rounded-md text-[11.5px] leading-[18px] whitespace-nowrap first:ml-auto last:mr-auto focus:outline-hidden ${
                    id === selected ? 'font-medium text-foreground' : 'text-muted-foreground'
                  }`}
                >
                  <span
                    className={`mx-auto mb-1.5 block w-[57px] rounded-md ring-offset-card transition-shadow group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 ${
                      id === selected ? 'ring-2 ring-primary ring-offset-2' : 'ring-1 ring-border group-hover:ring-input'
                    }`}
                  >
                    <Thumb card={card} assets={assets} />
                  </span>
                  {name}
                </button>
              ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 low:phone:mt-3">
            {isPhone && (
              <button
                type="button"
                className={`${PHONE_PRIMARY_BUTTON} ${waiting}`}
                aria-disabled={isWaitingForPicture}
                onClick={() => press(savesByShare ? 'share' : 'save')}
              >
                {t(isQueued && !hasNoPicture ? 'phone.drawingImage' : savesByShare ? 'phone.saveOrShare' : 'phone.saveImage')}
              </button>
            )}
            {isPhone && canShare && !savesByShare && (
              <Button
                type="button"
                variant="outline"
                className={waiting}
                aria-disabled={isWaitingForPicture}
                onClick={() => press('share')}
              >
                {t('analysis.share.button')}
              </Button>
            )}
            {!isPhone && hasCopy && (
              <Button
                ref={primaryRef}
                type="button"
                size="lg"
                className={waiting}
                aria-disabled={isWaitingForPicture}
                onClick={() => press('copy')}
              >
                {t(copyState === 'copied' ? 'share.copied' : 'share.copy')}
              </Button>
            )}
            {!isPhone && (
              <Button
                ref={hasCopy ? undefined : primaryRef}
                type="button"
                variant={hasCopy ? 'outline' : 'default'}
                size="lg"
                className={waiting}
                aria-disabled={isWaitingForPicture}
                onClick={() => press('save')}
              >
                {t('share.save')}
              </Button>
            )}
            {children}
          </div>
          <p
            ref={statusRef}
            role="status"
            className={`mt-2 min-h-5 text-center text-[13px] ${help ? 'font-medium text-brand' : 'text-muted-foreground'}`}
          >
            {copyState === 'failed'
              ? t('share.copyFailed')
              : shown &&
                (hasPaintFailed
                  ? t('share.failed')
                  : hasFailed && failedNote
                    ? failedNote
                    : isPhone && t(help ? HELP[help] : 'phone.pressImage'))}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
