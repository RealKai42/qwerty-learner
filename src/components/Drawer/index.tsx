import { DialogLayer, focusAtFirst, useFocusReturn } from '@/components/ui/dialog'
import { useLeaveWithoutAnimationEnd } from '@/hooks/useLeaveWithoutAnimationEnd'
import { useOwnTouchOutside } from '@/hooks/useOwnTouchOutside'
import { cn } from '@/utils/ui'
import { Dialog } from 'radix-ui'
import type { ReactNode, RefObject } from 'react'
import { useRef } from 'react'

type DrawerProps = {
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
  /** Gets the focus when the drawer opens, instead of its first button. */
  initialFocus?: RefObject<HTMLElement>
}

/** Comes in from the left edge, as high as the page. */
export default function Drawer({ open, onClose, children, className, initialFocus }: DrawerProps) {
  const focus = useFocusReturn({ onOpenAutoFocus: (event) => focusAtFirst(event, initialFocus) })
  const panelRef = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <DialogLayer isOpen={open} className="z-30">
          <Dialog.Overlay ref={useLeaveWithoutAnimationEnd<HTMLDivElement>(null)} className="window-overlay fixed inset-0 bg-overlay" />
          <Dialog.Content
            ref={useLeaveWithoutAnimationEnd(panelRef)}
            aria-describedby={undefined}
            {...focus}
            onPointerDownOutside={useOwnTouchOutside(panelRef)}
            className={cn(
              'fixed inset-y-0 left-0 flex w-140 max-w-[calc(100vw-3rem)] flex-col bg-card shadow-2xl focus:outline-hidden data-[state=closed]:pointer-events-none! data-[state=closed]:animate-out data-[state=closed]:duration-200 data-[state=closed]:ease-in data-[state=open]:animate-in data-[state=open]:duration-300 data-[state=open]:ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-safe:data-[state=closed]:slide-out-to-left motion-safe:data-[state=open]:slide-in-from-left motion-reduce:data-[state=closed]:fade-out-0 motion-reduce:data-[state=open]:fade-in-0',
              className,
            )}
          >
            {children}
          </Dialog.Content>
        </DialogLayer>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
