import { cn } from '@/utils/ui'
import type { ReactNode } from 'react'

/**
 * The place of a message under a list. The list gets shorter while the message is there, so that it covers no row and no
 * button.
 */
export default function ToastRow({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div role="status" className={cn('flex shrink-0 justify-center not-empty:py-2', className)}>
      {children}
    </div>
  )
}
