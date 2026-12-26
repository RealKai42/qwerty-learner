export const FOCUS_RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400'

/** A quiet button in the toolbar. Add TOOL_ON when its feature is on. */
export const TOOL_BUTTON = `flex h-8 min-w-[2rem] items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-sm transition-colors hover:bg-gray-100 dark:hover:bg-gray-800 phone:h-11 phone:min-w-[2.75rem] phone:text-[15px] ${FOCUS_RING}`
export const TOOL_OFF = 'text-gray-600 dark:text-gray-300'
export const TOOL_ON = 'text-indigo-600 dark:text-indigo-300'
export const TOOL_ICON = 'h-[18px] w-[18px]'
/** The text beside a tool icon. English is longer, so it needs a wider window. */
export const TOOL_LABEL = 'hidden lg:inline lg:[&:lang(en)]:hidden xl:[&:lang(en)]:inline'

/** An icon button without a colour for the pointer, for the icons that bring their own. */
export const COLORED_ICON_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-30 dark:text-gray-400 dark:hover:bg-gray-700 phone:h-11 phone:w-11 ${FOCUS_RING}`
export const ICON_BUTTON = `${COLORED_ICON_BUTTON} hover:text-gray-900 dark:hover:text-gray-100`

/** On a phone, it looks like the buttons above the keys. What a finger can press is higher than what there is to see. */
const BUTTON = `flex h-8 items-center justify-center whitespace-nowrap rounded-md px-3.5 text-sm font-medium transition-colors disabled:cursor-default disabled:opacity-40 phone:h-11 phone:rounded-full phone:border-[6px] phone:border-transparent phone:bg-clip-padding phone:px-3 phone:text-[15px] ${FOCUS_RING}`
export const PRIMARY_BUTTON = `${BUTTON} bg-indigo-600 text-white enabled:hover:bg-indigo-700 dark:bg-indigo-500 dark:enabled:hover:bg-indigo-400`
export const SECONDARY_BUTTON = `${BUTTON} bg-gray-100 text-gray-700 enabled:hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:enabled:hover:bg-gray-700`
export const DANGER_BUTTON = `${BUTTON} bg-red-600 text-white enabled:hover:bg-red-700`
export const OUTLINE_BUTTON = `${BUTTON} border border-gray-200 text-gray-700 enabled:hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 phone:bg-gray-500/10 dark:enabled:hover:bg-gray-700`
export const GHOST_BUTTON = `${BUTTON} text-gray-600 enabled:hover:bg-gray-100 dark:text-gray-300 dark:enabled:hover:bg-gray-700`
export const TEXT_LINK = `rounded hover:text-gray-900 dark:hover:text-gray-100 ${FOCUS_RING}`

export const PANEL = 'rounded-xl border border-gray-200 bg-white shadow-lg dark:border-gray-700 dark:bg-gray-800'
export const MENU_ITEM =
  'flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-sm text-gray-700 outline-none data-[highlighted]:bg-gray-100 dark:text-gray-200 dark:data-[highlighted]:bg-gray-700 phone:h-11 phone:text-[15px]'
