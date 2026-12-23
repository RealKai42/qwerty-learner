const FOCUS_RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400'

export const ICON_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-200/60 hover:text-gray-700 disabled:pointer-events-none disabled:opacity-30 dark:hover:bg-gray-700 dark:hover:text-gray-200 ${FOCUS_RING}`

export const TEXT_BUTTON = `flex h-8 items-center rounded-md px-3 text-sm text-gray-600 transition-colors hover:bg-gray-200/60 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700 ${FOCUS_RING}`

export const PRIMARY_BUTTON = `flex h-8 items-center rounded-md bg-indigo-500 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900 ${FOCUS_RING}`

export const SEGMENT = `rounded-[5px] px-3 py-1 text-sm transition-colors ${FOCUS_RING}`
