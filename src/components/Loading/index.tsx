import { cn } from '@/utils/ui'
import React from 'react'

/** Most waits are over before the eye would notice them, so the ring takes a moment to appear. */
export const LoadingUI: React.FC<{ className?: string }> = ({ className }) => (
  <div role="status" className={cn('h-8 w-8 animate-[fadeIn_0.2s_0.15s_both]', className)}>
    <div className="h-full w-full animate-spin rounded-full border-[3px] border-brand/20 border-t-brand motion-reduce:animate-[spin_1.5s_linear_infinite]" />
  </div>
)

const Loading: React.FC = () => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
      <LoadingUI />
    </div>
  )
}

export default React.memo(Loading)
