import { cn } from '@/utils/ui'
import type { HTMLAttributes } from 'react'

type KbdProps = HTMLAttributes<HTMLElement> & {
  /** On a button in a color of its own, the key takes the color of the text. */
  isOnColor?: boolean
}

/**
 * A key to press, drawn as one. A press on it is one on the button around it: where the keys change while the mouse is down,
 * such as Ctrl + Enter into Enter when a field loses the focus, the browser would otherwise not send the click.
 */
export function Kbd({ isOnColor = false, className, ...props }: KbdProps) {
  return (
    <kbd
      className={cn(
        'pointer-events-none inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[5px] px-1.5 pb-px font-sans text-[11px] leading-none font-medium',
        isOnColor ? 'bg-white/15 text-current shadow-[inset_0_-1.5px_0_rgb(0_0_0/0.16)]' : 'key-cap text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}

/** The keys of a shortcut, from what `formatHotkey` gives: Ctrl + J. */
export function Shortcut({ keys, isOnColor }: { keys: string; isOnColor?: boolean }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {keys.split(' + ').map((key) => (
        <Kbd key={key} isOnColor={isOnColor}>
          {key}
        </Kbd>
      ))}
    </span>
  )
}
