import type { ReactNode } from 'react'

/** The buttons of the page. They stay at the same height for every card, so that the hand and the eye know where they are. */
export default function Bottom({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[640px] shrink-0 pt-2 pb-6 phone:pb-[calc(1rem+env(safe-area-inset-bottom))] phone:low:flex phone:low:items-center phone:low:gap-3 phone:low:pb-[calc(0.5rem+env(safe-area-inset-bottom))] phone:low:*:first:grow [@media(max-height:640px)]:pb-3">
      {children}
    </div>
  )
}
