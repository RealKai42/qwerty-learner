import { Shortcut } from '@/components/ui/kbd'
import { formatHotkey } from '@/utils/hotkeys'
import { cn } from '@/utils/ui'
import { Tooltip as TooltipPrimitive } from 'radix-ui'
import type { ReactNode, SyntheticEvent } from 'react'

export type TooltipProps = {
  children: ReactNode
  /** 显示文本 */
  content: ReactNode
  /** Drawn as keys after the text, in the way of the settings: `ctrl+j`. An empty string is no hotkey. */
  hotkey?: string
  /** 位置 */
  placement?: 'top' | 'bottom' | 'left'
  className?: string
}

/** Goes around the page. While the pointer moves along the buttons, only the first tooltip waits. */
export const TooltipProvider = ({ children }: { children: ReactNode }) => (
  <TooltipPrimitive.Provider delayDuration={250} skipDelayDuration={400}>
    {children}
  </TooltipPrimitive.Provider>
)

/** React also tells about what happens in a dialog that the button has opened. */
const isInside = ({ currentTarget, target }: SyntheticEvent) => currentTarget.contains(target as Node)

const Tooltip = ({ children, content, hotkey, className, placement = 'top' }: TooltipProps) => (
  <TooltipPrimitive.Root disableHoverableContent>
    <TooltipPrimitive.Trigger
      asChild
      // The focus that a click or a closed dialog leaves behind is not a question.
      onFocus={(event) => (!isInside(event) || !event.target.matches(':focus-visible')) && event.preventDefault()}
      onPointerMove={(event) => !isInside(event) && event.preventDefault()}
    >
      <div className={cn('relative', className)}>{children}</div>
    </TooltipPrimitive.Trigger>
    <TooltipPrimitive.Portal>
      {/* A tap would leave it on show, and there it mostly names keys. */}
      <TooltipPrimitive.Content
        side={placement}
        sideOffset={6}
        collisionPadding={8}
        className="tooltip pointer-events-none z-50 origin-(--radix-tooltip-content-transform-origin) animate-in duration-100 fade-in-0 motion-safe:zoom-in-95 [@media(hover:none)]:hidden"
      >
        {content}
        {hotkey && <Shortcut keys={formatHotkey(hotkey)} isOnColor />}
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  </TooltipPrimitive.Root>
)

export default Tooltip
