import { FOCUS_RING } from '@/components/ui/styles'

export const TYPED = 'text-success'
export const UNTYPED = 'text-destructive'

/** A finger needs 44 pixels. */
export const PHONE_ICON_BUTTON = `flex h-11 min-w-10.5 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-accent disabled:opacity-30 ${FOCUS_RING}`

const LARGE = `flex h-[52px] w-full items-center justify-center rounded-xl px-3 text-[17px] font-semibold transition-colors disabled:opacity-40 ${FOCUS_RING}`
export const PHONE_PRIMARY_BUTTON = `${LARGE} bg-primary text-white active:bg-indigo-700 dark:active:bg-indigo-400`
export const PHONE_BUTTON = `${LARGE} bg-muted text-foreground active:bg-border`

/** One of the kinds or the parts that a list is divided into, in a button of 44 pixels. */
export const toPill = (isCurrent: boolean) =>
  `rounded-full px-3 py-1.5 text-[15px] leading-5 ${
    isCurrent ? 'bg-gray-100 font-medium text-gray-900 dark:bg-gray-800 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'
  }`
