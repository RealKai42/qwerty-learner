import { FOCUS_RING } from '@/components/ui/styles'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import IconCheck from '~icons/tabler/check'

type SheetChoiceProps = {
  isCurrent: boolean
  /** Whether it was practiced before. */
  isDone: boolean
  /** Whether it has the whole width, for a name. */
  isWide: boolean
  disabled?: boolean
  /** The whole name, where there is only a number to see. */
  label?: string
  onClick: () => void
  children: ReactNode
}

/** A chapter, a group or a part in a sheet. The sheet opens with the current one in view. */
export default function SheetChoice({ isCurrent, isDone, isWide, disabled, label, onClick, children }: SheetChoiceProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLButtonElement>(null)
  // The sheet is not in the page yet when a layout effect runs.
  useEffect(() => {
    if (isCurrent) ref.current?.scrollIntoView({ block: 'center' })
    // Only when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <button
      ref={ref}
      type="button"
      aria-current={isCurrent}
      aria-label={label && (isDone ? `${label} ${t('phone.practiced')}` : label)}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 items-center gap-0.5 rounded-lg text-[15px] disabled:opacity-40 ${
        isWide ? 'justify-between px-3' : 'justify-center px-0.5'
      } ${
        isCurrent
          ? 'bg-indigo-50 font-semibold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300'
          : 'bg-gray-50 text-gray-700 active:bg-gray-100 dark:bg-gray-800 dark:text-gray-200 dark:active:bg-gray-700'
      } ${FOCUS_RING}`}
    >
      <span className="truncate">{children}</span>
      {isDone && (
        <IconCheck role="img" aria-label={t('phone.practiced')} className="h-3.5 w-3.5 shrink-0 text-green-700 dark:text-green-400" />
      )}
    </button>
  )
}
