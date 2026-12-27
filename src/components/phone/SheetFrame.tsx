import { useNoSecondTap } from './useNoSecondTap'
import { useSwipeDown } from './useSwipeDown'
import { BACKDROP_TRANSITION } from '@/components/ui/transitions'
import { useCloseOnBack } from '@/hooks/useCloseOnBack'
import { Dialog, Transition } from '@headlessui/react'
import type { MouseEvent, ReactNode, RefObject } from 'react'
import { Fragment, useCallback, useRef } from 'react'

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

  return (
    <Transition.Root appear show={isOpen} as={Fragment} afterLeave={onLeft}>
      <Dialog as="div" className="relative z-50" onClose={onClose} initialFocus={panelRef}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black/40 dark:bg-black/60" />
        </Transition.Child>
        <div
          className={`fixed inset-x-0 bottom-0 flex flex-col wide:inset-y-0 wide:max-h-none wide:justify-center wide:py-4 ${heightClassName}`}
        >
          <Transition.Child
            as={Fragment}
            enter="transition ease-out duration-200"
            enterFrom="opacity-0 motion-safe:translate-y-8"
            enterTo="opacity-100"
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0 motion-safe:translate-y-8"
          >
            <Dialog.Panel
              ref={setPanel}
              tabIndex={-1}
              onClickCapture={onClick}
              className={`relative mx-auto flex min-h-0 w-full max-w-lg flex-col overflow-clip rounded-t-2xl bg-white text-gray-900 focus:outline-none wide:rounded-b-2xl dark:bg-gray-900 dark:text-gray-100 ${className}`}
            >
              <span
                aria-hidden
                className="absolute left-1/2 top-1.5 z-10 h-1 w-9 -translate-x-1/2 rounded-full bg-gray-300 dark:bg-gray-600"
              />
              {children}
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  )
}
