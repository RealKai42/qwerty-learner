/* eslint-disable react/prop-types */
import Tooltip from '@/components/Tooltip'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useLeaveWithoutAnimationEnd } from '@/hooks/useLeaveWithoutAnimationEnd'
import { useOwnTouchOutside } from '@/hooks/useOwnTouchOutside'
import { findOpener } from '@/utils/hotkeys'
import { cn } from '@/utils/ui'
import { Dialog as DialogPrimitive } from 'radix-ui'
import * as React from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

type DialogContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  /** What the button to close is called. Without a name, the dialog brings its own button. */
  closeLabel?: string | null
  closeClassName?: string
  /**
   * Gets the focus when the dialog opens, instead of the first button. With 'window', no button has it, because Enter and
   * Space can be meant for what was there before.
   */
  initialFocus?: 'window' | React.RefObject<HTMLElement>
  /** The dialog has closed and is out of sight. */
  onLeft?: () => void
}

/**
 * Holds the shade and the dialog over it, for a dialog that is not inside of its shade. Radix would put each of them on the
 * page by itself, and leave when it has faded out. When the dialog opens again in between, only the shade would be new, and
 * so lie over the dialog and take every touch.
 */
export const DialogLayer = React.forwardRef<HTMLDivElement, { isOpen: boolean; className: string; children: React.ReactNode }>(
  function DialogLayer({ isOpen, className, children }, ref) {
    return (
      <div
        ref={useLeaveWithoutAnimationEnd(ref)}
        data-state={isOpen ? 'open' : 'closed'}
        className={cn('dialog-layer relative', className)}
      >
        {children}
      </div>
    )
  },
)

/** The dialog stays on the page while it fades out. */
export function LeaveListener({ onLeft }: { onLeft: () => void }) {
  const markerRef = React.useRef<HTMLSpanElement>(null)
  const latestRef = React.useRef(onLeft)
  latestRef.current = onLeft
  React.useLayoutEffect(() => {
    const dialog = markerRef.current?.closest<HTMLElement>('[role="dialog"]')
    return () => {
      if (dialog?.dataset.state === 'closed') latestRef.current()
    }
  }, [])
  return <span ref={markerRef} hidden />
}

/**
 * Gives the focus back to where it was before the dialog opened. Radix only does that for a button of its own. Goes on the
 * content of the dialog, which can still keep it from happening.
 */
export function useFocusReturn(props: FocusProps) {
  const openerRef = React.useRef<Element | null>(null)
  return {
    onOpenAutoFocus: (event: Event) => {
      openerRef.current = findOpener()
      props.onOpenAutoFocus?.(event)
    },
    onCloseAutoFocus: (event: Event) => {
      props.onCloseAutoFocus?.(event)
      if (event.defaultPrevented) return
      event.preventDefault()
      // While the dialog was fading out, the user may have gone on to a field of the page.
      if (document.activeElement && document.activeElement !== document.body) return
      if (openerRef.current instanceof HTMLElement) openerRef.current.focus({ preventScroll: true })
    },
  }
}
type FocusProps = Pick<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, 'onOpenAutoFocus' | 'onCloseAutoFocus'>

/** For `onOpenAutoFocus`. */
export function focusAtFirst(event: Event, target?: 'window' | React.RefObject<HTMLElement>) {
  if (event.defaultPrevented || !target) return
  const element = target === 'window' ? event.currentTarget : target.current
  if (!(element instanceof HTMLElement)) return
  event.preventDefault()
  element.focus({ preventScroll: true })
}

/** A window over the page. One that is higher than the page scrolls. */
const DialogContent = React.forwardRef<HTMLDivElement, DialogContentProps>(function DialogContent(
  {
    className,
    children,
    onKeyDown,
    closeLabel,
    closeClassName,
    initialFocus,
    onOpenAutoFocus,
    onCloseAutoFocus,
    onPointerDownOutside,
    onLeft,
    ...props
  },
  ref,
) {
  const { t } = useTranslation()
  const focus = useFocusReturn({
    onOpenAutoFocus: (event) => {
      onOpenAutoFocus?.(event)
      focusAtFirst(event, initialFocus)
    },
    onCloseAutoFocus,
  })
  const closeRef = React.useRef<HTMLButtonElement>(null)
  const ignoreOldTouch = useOwnTouchOutside(closeRef)
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        ref={useLeaveWithoutAnimationEnd<HTMLDivElement>(null)}
        className="window-overlay fixed inset-0 z-50 overflow-y-auto bg-overlay"
      >
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPrimitive.Content
            ref={useLeaveWithoutAnimationEnd(ref)}
            aria-describedby={undefined}
            {...focus}
            onPointerDownOutside={(event) => {
              ignoreOldTouch(event)
              onPointerDownOutside?.(event)
              // The scrollbar belongs to the dialog.
              const { offsetX, target } = event.detail.originalEvent
              if (target instanceof HTMLElement && offsetX > target.clientWidth) event.preventDefault()
            }}
            onKeyDown={(event) => {
              onKeyDown?.(event)
              // A list that belongs to the dialog is not inside of it.
              const isInside = event.currentTarget.contains(event.target as Node)
              if (event.key !== 'Escape' || event.nativeEvent.isComposing || !isInside) return
              // Radix hears Esc only once it has drawn the dialog a third time. On a busy computer the key can come before that,
              // and nothing happened. When Radix has let the key pass, the dialog closes here.
              const { nativeEvent, currentTarget } = event
              window.setTimeout(() => {
                if (!nativeEvent.defaultPrevented && currentTarget.dataset.state === 'open') closeRef.current?.click()
              })
            }}
            className={cn(
              'relative w-full max-w-lg rounded-xl bg-card p-6 text-left text-foreground shadow-2xl ease-out focus:outline-hidden data-[state=closed]:animate-out data-[state=closed]:duration-150 data-[state=open]:animate-in data-[state=open]:duration-200 motion-safe:data-[state=closed]:zoom-out-97 motion-safe:data-[state=open]:slide-in-from-bottom-2 motion-safe:data-[state=open]:zoom-in-96 dark:ring-1 dark:ring-white/10',
              className,
            )}
            {...props}
          >
            {children}
            <Tooltip content={t('common.close')} hotkey="esc" placement="bottom" className={cn('absolute top-3 right-3', closeClassName)}>
              <DialogPrimitive.Close
                ref={closeRef}
                type="button"
                aria-label={closeLabel ?? t('common.close')}
                hidden={closeLabel === null}
                className={ICON_BUTTON}
              >
                <IconX className="h-5 w-5" />
              </DialogPrimitive.Close>
            </Tooltip>
            {onLeft && <LeaveListener onLeft={onLeft} />}
          </DialogPrimitive.Content>
        </div>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  )
})

const DialogTitle = React.forwardRef<HTMLHeadingElement, React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>>(function DialogTitle(
  { className, ...props },
  ref,
) {
  return <DialogPrimitive.Title ref={ref} className={cn('text-[17px] leading-6 font-semibold text-foreground', className)} {...props} />
})

const DialogDescription = React.forwardRef<HTMLParagraphElement, React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>>(
  function DialogDescription({ className, ...props }, ref) {
    return <DialogPrimitive.Description ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
  },
)

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger }
