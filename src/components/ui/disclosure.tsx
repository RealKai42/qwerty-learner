import { FOCUS_RING } from '@/components/ui/styles'
import { cn } from '@/utils/ui'
import type { ReactNode } from 'react'
import IconChevronRight from '~icons/tabler/chevron-right'

type DisclosureProps = {
  title: ReactNode
  /** In a frame, the whole line opens it. */
  isFramed?: boolean
  className?: string
  children: ReactNode
}

/** A line that opens to show more. It works before the scripts do, and the search of the browser finds what is in it. */
export function Disclosure({ title, isFramed = false, className, children }: DisclosureProps) {
  return (
    <details className={cn('disclosure group/disclosure', isFramed && 'rounded-lg border border-border', className)}>
      <summary
        className={cn(
          'flex cursor-pointer items-center gap-1.5 transition-colors select-none hover:text-foreground [&::-webkit-details-marker]:hidden',
          isFramed ? 'rounded-lg px-3.5 py-3 hover:bg-accent active:bg-accent-press' : '-ml-1 w-max max-w-full rounded-sm pr-1',
          FOCUS_RING,
        )}
      >
        <IconChevronRight
          className="h-4 w-4 shrink-0 text-faint-foreground transition-transform duration-200 group-open/disclosure:rotate-90 motion-reduce:transition-none"
          aria-hidden
        />
        <span className="min-w-0">{title}</span>
      </summary>
      {children}
    </details>
  )
}
