export const FOCUS_RING = 'focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring'

/** Something quiet to press, such as a row of a list: it takes on a little colour under the pointer, and more when it is down. */
export const SURFACE = 'transition-colors hover:bg-accent active:bg-accent-press'

/** A card to press, and the one that is the current one. */
export const CARD_OFF = `border-border hover:border-input ${SURFACE}`
export const CARD_ON = 'border-brand-line bg-brand-soft transition-colors hover:bg-brand-soft-hover'

/** A choice in a row of them that filters a list. For a button with `aria-pressed`, or a radio button. */
export const CHIP = `rounded-md px-2.5 py-1 text-sm whitespace-nowrap text-secondary-foreground ${SURFACE} aria-pressed:bg-brand-soft aria-pressed:font-medium aria-pressed:text-brand data-[state=checked]:bg-brand-soft data-[state=checked]:font-medium data-[state=checked]:text-brand ${FOCUS_RING}`

const FIELD_LOOK =
  'rounded-md border border-input bg-background text-foreground transition-[border-color,box-shadow] placeholder:text-faint-foreground'
/** A place to type in. */
export const FIELD = `${FIELD_LOOK} hover:border-input-hover focus:border-ring focus:ring-3 focus:ring-ring/25 focus:outline-hidden`
/** The frame around an input that has something else beside it. */
export const FIELD_AROUND = `${FIELD_LOOK} not-focus-within:hover:border-input-hover focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/25`
/** An input in a table, which looks like text until the pointer or the caret is there. */
export const CELL_FIELD =
  'h-8 min-w-0 rounded-md border border-transparent bg-transparent px-2 py-0 text-sm text-foreground transition-[border-color,box-shadow] hover:border-input focus:border-ring focus:bg-background focus:ring-2 focus:ring-ring/25 focus:outline-hidden'

/** A quiet button in the toolbar. Add TOOL_ON when its feature is on. */
export const TOOL_BUTTON = `flex h-8 min-w-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-1.5 text-sm ${SURFACE} phone:h-11 phone:min-w-11 phone:text-[15px] ${FOCUS_RING}`
export const TOOL_OFF = 'text-secondary-foreground'
export const TOOL_ON = 'text-brand'
export const TOOL_ICON = 'h-[18px] w-[18px]'
/** The text beside a tool icon. English is longer, so it needs a wider window. */
export const TOOL_LABEL = 'hidden lg:inline lg:[&:lang(en)]:hidden xl:[&:lang(en)]:inline'

/** An icon button without a colour for the pointer, for the icons that bring their own. */
export const COLORED_ICON_BUTTON = `flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground ${SURFACE} disabled:pointer-events-none disabled:opacity-30 phone:h-11 phone:w-11 ${FOCUS_RING}`
export const ICON_BUTTON = `${COLORED_ICON_BUTTON} hover:text-foreground`

/** An icon in each row of a list, where they would be louder than the text. They come forward in the row under the pointer, a `group`. Without a pointer that hovers, they stay as they are. */
export const ROW_ICON_BUTTON = `${ICON_BUTTON} [@media(hover:hover)]:not-hover:text-faint-foreground group-hover:not-hover:text-muted-foreground group-focus-within:not-hover:text-muted-foreground`

export const TEXT_LINK = `rounded-sm hover:text-foreground ${FOCUS_RING}`

export const PANEL = 'rounded-xl border border-border bg-card shadow-lg'
export const MENU_ITEM =
  'flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-md px-2.5 text-sm text-secondary-foreground outline-hidden data-highlighted:bg-accent active:bg-accent-press phone:h-11 phone:text-[15px]'
