export const FOCUS_RING = 'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring'

/** A quiet button in the toolbar. Add TOOL_ON when its feature is on. */
export const TOOL_BUTTON = `flex h-8 min-w-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-sm transition-colors hover:bg-accent phone:h-11 phone:min-w-11 phone:text-[15px] ${FOCUS_RING}`
export const TOOL_OFF = 'text-secondary-foreground'
export const TOOL_ON = 'text-brand'
export const TOOL_ICON = 'h-[18px] w-[18px]'
/** The text beside a tool icon. English is longer, so it needs a wider window. */
export const TOOL_LABEL = 'hidden lg:inline lg:[&:lang(en)]:hidden xl:[&:lang(en)]:inline'

/** An icon button without a colour for the pointer, for the icons that bring their own. */
export const COLORED_ICON_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-30 phone:h-11 phone:w-11 ${FOCUS_RING}`
export const ICON_BUTTON = `${COLORED_ICON_BUTTON} hover:text-foreground`

export const TEXT_LINK = `rounded-sm hover:text-foreground ${FOCUS_RING}`

export const PANEL = 'rounded-xl border border-border bg-card shadow-lg'
export const MENU_ITEM =
  'flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-sm text-secondary-foreground outline-hidden data-highlighted:bg-accent phone:h-11 phone:text-[15px]'
