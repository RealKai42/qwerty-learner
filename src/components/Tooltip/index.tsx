import { Shortcut } from '@/components/ui/kbd'
import { formatHotkey } from '@/utils/hotkeys'
import { cn } from '@/utils/ui'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import type { PointerEvent, ReactNode, SyntheticEvent } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

export type TooltipProps = {
  children: ReactNode
  /** 显示文本 */
  content: ReactNode
  /** Drawn as keys after the text, in the way of the settings: `ctrl+j`. An empty string is no hotkey. */
  hotkey?: string
  /** 位置 */
  placement?: 'top' | 'bottom' | 'left'
  /** Pixels between the tooltip and what it is about. */
  gap?: number
  className?: string
  /** Something to say at once, such as what a click has done. It takes the place of the content for as long as it is set. */
  notice?: string
}

const DELAY = 250
/** While the pointer moves along the buttons, only the first tooltip waits. */
const SKIP_TIME = 400
let current: { close: () => void } | undefined
let lastClosed = -Infinity

/** React also tells about what happens in a dialog that the button has opened. */
const isInside = ({ currentTarget, target }: SyntheticEvent) => currentTarget.contains(target as Node)

/** Most tooltips are never on show, and a new word brings many of them. So there is nothing but the wrapper until one is. */
export default function Tooltip({ children, className, notice, ...rest }: TooltipProps) {
  const [isOpen, setIsOpen] = useState(false)
  const timerRef = useRef<number>()
  const [self] = useState(() => ({
    open: () => {
      window.clearTimeout(timerRef.current)
      if (current !== self) current?.close()
      current = self
      setIsOpen(true)
    },
    close: () => {
      window.clearTimeout(timerRef.current)
      if (current !== self) return
      current = undefined
      lastClosed = performance.now()
      setIsOpen(false)
    },
  }))
  useEffect(() => self.close, [self])

  const onPointerEnter = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || !isInside(event)) return
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(self.open, current || performance.now() - lastClosed < SKIP_TIME ? 0 : DELAY)
  }

  return (
    <div
      className={cn('relative', className)}
      onPointerEnter={onPointerEnter}
      onPointerLeave={self.close}
      onPointerDown={self.close}
      onClick={self.close}
      // The focus that a click or a closed dialog leaves behind is not a question.
      onFocus={(event) => isInside(event) && event.target.matches(':focus-visible') && self.open()}
      onBlur={self.close}
    >
      {children}
      {(notice || isOpen) && (
        <Bubble onClose={self.close} {...rest} {...(notice && { content: notice, hotkey: undefined, isNotice: true })} />
      )}
    </div>
  )
}

function Bubble({
  content,
  hotkey,
  placement = 'top',
  gap = 6,
  isNotice,
  onClose,
}: Omit<TooltipProps, 'children' | 'className' | 'notice'> & { isNotice?: boolean; onClose: () => void }) {
  // Radix would take Esc for the tooltip alone, but the key is meant for the dialog or the page. So the tooltip is gone
  // before Radix hears of the key.
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') flushSync(onClose)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  return (
    <TooltipPrimitive.Provider>
      <TooltipPrimitive.Root open disableHoverableContent onOpenChange={(isOpen) => !isOpen && onClose()}>
        <TooltipPrimitive.Trigger asChild>
          <span aria-hidden className="pointer-events-none absolute inset-0" />
        </TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          {/* A tap would leave it on show, and there it mostly names keys. */}
          <TooltipPrimitive.Content
            side={placement}
            sideOffset={gap}
            collisionPadding={8}
            className={`tooltip pointer-events-none z-50 origin-(--radix-tooltip-content-transform-origin) animate-in duration-100 fade-in-0 motion-safe:zoom-in-95 ${isNotice ? '' : '[@media(hover:none)]:hidden'}`}
          >
            {content}
            {hotkey && <Shortcut keys={formatHotkey(hotkey)} isOnColor />}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}
