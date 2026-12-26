import { FOCUS_RING } from '@/components/ui/styles'

export const TYPED = 'text-green-700 dark:text-green-400'
export const UNTYPED = 'text-red-600 dark:text-red-400'

/** A finger needs 44 pixels. */
export const PHONE_ICON_BUTTON = `flex h-11 min-w-[2.625rem] shrink-0 items-center justify-center rounded-lg text-gray-500 active:bg-gray-100 disabled:opacity-30 dark:text-gray-400 dark:active:bg-gray-800 ${FOCUS_RING}`

const LARGE = `flex h-[52px] w-full items-center justify-center rounded-xl px-3 text-[17px] font-semibold transition-colors disabled:opacity-40 ${FOCUS_RING}`
export const PHONE_PRIMARY_BUTTON = `${LARGE} bg-indigo-600 text-white active:bg-indigo-700 dark:bg-indigo-500 dark:active:bg-indigo-400`
export const PHONE_BUTTON = `${LARGE} bg-gray-100 text-gray-900 active:bg-gray-200 dark:bg-gray-800 dark:text-gray-100 dark:active:bg-gray-700`

/** One of the kinds or the parts that a list is divided into, in a button of 44 pixels. */
export const toPill = (isCurrent: boolean) =>
  `rounded-full px-3 py-1.5 text-[15px] leading-5 ${
    isCurrent ? 'bg-gray-100 font-medium text-gray-900 dark:bg-gray-800 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'
  }`
