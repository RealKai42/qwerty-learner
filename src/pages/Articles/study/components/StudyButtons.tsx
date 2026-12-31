import { PHONE_BUTTON, PHONE_PRIMARY_BUTTON } from '@/components/phone/styles'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { useIsPhone } from '@/hooks/useIsPhone'
import type { ReactNode } from 'react'

type StudyButtonProps = { onClick: () => void; children: ReactNode }

/** What Enter does too, unless it is for something else at the moment. */
export function MainButton({ onClick, children, hasEnter = true }: StudyButtonProps & { hasEnter?: boolean }) {
  const isPhone = useIsPhone()
  if (isPhone)
    return (
      <button type="button" className={`${PHONE_PRIMARY_BUTTON} text-[16px]!`} onClick={onClick}>
        {children}
      </button>
    )
  return (
    <Button type="button" size="lg" className="gap-2" onClick={onClick}>
      {children}
      {hasEnter && <Kbd isOnColor>Enter</Kbd>}
    </Button>
  )
}

export function OtherButton({ onClick, children }: StudyButtonProps) {
  const isPhone = useIsPhone()
  if (isPhone)
    return (
      <button type="button" className={`${PHONE_BUTTON} text-[16px]!`} onClick={onClick}>
        {children}
      </button>
    )
  return (
    <Button type="button" size="lg" variant="outline" onClick={onClick}>
      {children}
    </Button>
  )
}
