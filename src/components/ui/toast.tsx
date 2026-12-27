import { FOCUS_RING } from '@/components/ui/styles'
import { cn } from '@/utils/ui'
import type { ReactNode } from 'react'

/** A button on a `Toast`, which is dark in both themes. */
export const TOAST_BUTTON = `flex h-8 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-white/10 active:bg-white/20 ${FOCUS_RING}`

/** A short message at the lower edge of the window. The place is up to the one who shows it. */
export function Toast({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'pointer-events-auto flex min-h-12 max-w-md animate-in items-center gap-3 rounded-xl bg-tip py-2 pr-2 pl-4 text-sm text-tip-foreground shadow-lg duration-200 fade-in motion-safe:slide-in-from-bottom-2',
        className,
      )}
    >
      {children}
    </div>
  )
}
