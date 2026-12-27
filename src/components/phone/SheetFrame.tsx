import { useNoSecondTap } from './useNoSecondTap'
import { useSwipeDown } from './useSwipeDown'
import { DialogLayer, LeaveListener, focusAtFirst, useFocusReturn } from '@/components/ui/dialog'
import { useCloseOnBack } from '@/hooks/useCloseOnBack'
import { useLeaveWithoutAnimationEnd } from '@/hooks/useLeaveWithoutAnimationEnd'
import { useOwnTouchOutside } from '@/hooks/useOwnTouchOutside'
import { Dialog } from 'radix-ui'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import { Fragment, useCallback, useLayoutEffect, useRef, useState } from 'react'

type SheetFrameProps = {
  isOpen: boolean
  /** For a tap on the page behind it, and for Escape. */
  onClose: () => void
  /** For a finger that pulls the sheet down. */
  onPullDown?: () => void
  /** For the back button of the phone. The sheet can stay open, and go back a step. */
  onBack?: () => void
  /** The page has a step of its own in the history for the sheet. */
  isInHistory?: boolean
  /** The sheet is out of sight. */
  onLeft?: () => void
  onClickCapture?: (event: MouseEvent) => void
  /** Gets the focus. On the first button, an iPhone would show a ring, as if someone used a keyboard. */
  panelRef?: RefObject<HTMLDivElement>
  /** How much of the screen it can take. */
  heightClassName?: string
  className?: string
  children: ReactNode
}

/** What a phone shows over the page: from the bottom, where the thumbs are. On a wide page, it is a window in the middle. */
export default function SheetFrame(props: SheetFrameProps) {
  const {
    isOpen,
    onClose,
    onPullDown = onClose,
    onBack = onClose,
    onLeft,
    onClickCapture,
    panelRef: givenRef,
    isInHistory = false,
    className = '',
    children,
  } = props
  const { heightClassName = 'max-h-[85dvh]' } = props
  useCloseOnBack(isOpen && !isInHistory, onBack)
  const ownRef = useRef<HTMLDivElement>(null)
  const panelRef = givenRef ?? ownRef
  const swipeRef = useSwipeDown(onPullDown)
  useNoSecondTap(isOpen)
  const focus = useFocusReturn({ onOpenAutoFocus: (event) => focusAtFirst(event, panelRef) })
  const ignoreOldTouch = useOwnTouchOutside(panelRef)
  const onClick = (event: MouseEvent) => {
    if (isOpen) return onClickCapture?.(event)
    // While the sheet leaves, its buttons are on the way to somewhere else.
    event.preventDefault()
    event.stopPropagation()
  }
  const setPanel = useCallback(
    (panel: HTMLDivElement | null) => {
      swipeRef(panel)
      ;(panelRef as { current: HTMLDivElement | null }).current = panel
    },
    [swipeRef, panelRef],
  )
  // What it holds starts anew each time, also when the sheet opens again before it is gone: scrolled to the top, for one.
  const [openings, setOpenings] = useState(0)
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) setOpenings(openings + 1)
  }
  useLayoutEffect(() => {
    // A sheet that opens again before it is gone is the same one, and still where the finger sent it.
    if (isOpen && panelRef.current) Object.assign(panelRef.current.style, { transition: '', transform: '' })
  }, [isOpen, panelRef])

  return (
    <Dialog.Root open={isOpen} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <DialogLayer isOpen={isOpen} className="z-50">
          <Dialog.Overlay
            ref={useLeaveWithoutAnimationEnd<HTMLDivElement>(null)}
            className="window-overlay fixed inset-0 bg-black/40 dark:bg-black/60"
          />
          <div
            className={`pointer-events-none fixed inset-x-0 bottom-0 flex flex-col wide:inset-y-0 wide:max-h-none wide:justify-center wide:py-4 ${heightClassName}`}
          >
            <Dialog.Content
              ref={useLeaveWithoutAnimationEnd(setPanel)}
              aria-describedby={undefined}
              {...focus}
              onPointerDownOutside={ignoreOldTouch}
              onClickCapture={onClick}
              className={`sheet pointer-events-auto relative mx-auto flex min-h-0 w-full max-w-lg flex-col overflow-clip rounded-t-2xl bg-background text-foreground focus:outline-hidden wide:rounded-b-2xl ${className}`}
            >
              <span
                aria-hidden
                className="absolute top-1.5 left-1/2 z-10 h-1 w-9 -translate-x-1/2 rounded-full bg-gray-300 dark:bg-gray-600"
              />
              <Fragment key={openings}>{children}</Fragment>
              {onLeft && <LeaveListener onLeft={onLeft} />}
            </Dialog.Content>
          </div>
        </DialogLayer>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
