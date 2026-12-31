import { useIsPhone } from '@/hooks/useIsPhone'
import type { ReactNode } from 'react'

type StudyEndProps = { title: string; children: ReactNode; /** The main one first. */ buttons: ReactNode }

/** What the user has done, and what comes next. On a phone, the buttons are where the thumb is. */
export default function StudyEnd({ title, children, buttons }: StudyEndProps) {
  const isPhone = useIsPhone()
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <section className="mx-auto my-auto w-full max-w-[560px] py-4">
          <h2 className="text-[28px] leading-9 font-semibold text-balance text-foreground">{title}</h2>
          {children}
          {!isPhone && <div className="mt-7 flex flex-wrap gap-3">{buttons}</div>}
        </section>
      </div>
      {isPhone && (
        <div className="flex shrink-0 flex-col-reverse gap-2.5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] low:flex-row-reverse">
          {buttons}
        </div>
      )}
    </>
  )
}
