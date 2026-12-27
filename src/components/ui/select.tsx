import { GROW } from '@/components/ui/menu'
import { FOCUS_RING, PANEL } from '@/components/ui/styles'
import { returnFocusIfTabbed } from '@/utils/hotkeys'
import { cn } from '@/utils/ui'
import { Select as SelectPrimitive } from 'radix-ui'
import * as React from 'react'
import IconCheck from '~icons/tabler/check'

export type SelectOption = {
  value: string
  content: React.ReactNode
  /** What typing finds, when it is not the content. */
  text?: string
  disabled?: boolean
  /** A control of its own at the end, which does not choose the option. */
  action?: React.ReactNode
}

type SelectProps = {
  value: string
  options: readonly SelectOption[]
  /** Also for the option that is the current one. */
  onChoose: (value: string) => void
  onOpenChange?: (isOpen: boolean) => void
  /** The button. It has to pass on its `ref` and props. */
  children: React.ReactElement
  className?: string
}

/** A list of options, open at the current one. The practice does not get the focus of its button back. */
export function Select({ value, options, onChoose, onOpenChange, children, className }: SelectProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const pressedRef = React.useRef<string>()
  const [isOpen, setIsOpen] = React.useState(false)
  const press = (option: string | undefined) => (pressedRef.current = option)
  return (
    <SelectPrimitive.Root
      value={value}
      onValueChange={onChoose}
      open={isOpen}
      onOpenChange={(isOpen) => {
        setIsOpen(isOpen)
        onOpenChange?.(isOpen)
        // Radix does not tell when someone chooses what is chosen already.
        if (!isOpen && pressedRef.current === value) onChoose(value)
        press(undefined)
      }}
    >
      {/* A button gets its name from its text. The combobox that Radix makes of it would have none. */}
      <SelectPrimitive.Trigger ref={triggerRef} asChild role="button" aria-haspopup="listbox" aria-autocomplete={undefined}>
        {children}
      </SelectPrimitive.Trigger>
      {/* Radix draws the options of a closed list too, which takes time with each word when there are hundreds of chapters. */}
      {isOpen && (
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            align="start"
            sideOffset={6}
            collisionPadding={8}
            onCloseAutoFocus={(event) => returnFocusIfTabbed(event, triggerRef.current)}
            className={cn(PANEL, GROW, 'select-list z-50 flex min-w-(--radix-select-trigger-width) flex-col overflow-hidden', className)}
          >
            <Options>
              {options.map(({ value: option, content, text, disabled, action }) => (
                <SelectPrimitive.Item
                  key={option}
                  value={option}
                  textValue={text}
                  disabled={disabled}
                  onPointerUp={() => press(option)}
                  onClick={() => press(option)}
                  onKeyDown={({ key }) => press(key === 'Enter' || key === ' ' ? option : undefined)}
                  className="group flex h-8 cursor-pointer items-center gap-2 rounded-md pr-2.5 pl-2 text-sm text-secondary-foreground outline-hidden select-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-accent data-[state=checked]:font-medium data-[state=checked]:text-foreground"
                >
                  <span className="flex w-4 shrink-0 justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <IconCheck className="h-4 w-4 text-brand" />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  <SelectPrimitive.ItemText asChild>
                    <span className="flex min-w-0 flex-1 items-center gap-2">{content}</span>
                  </SelectPrimitive.ItemText>
                  {action && (
                    <span
                      className="flex shrink-0 items-center"
                      onPointerUp={(event) => event.stopPropagation()}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {action}
                    </span>
                  )}
                </SelectPrimitive.Item>
              ))}
            </Options>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      )}
    </SelectPrimitive.Root>
  )
}

/** The current option is in the middle at first, so that there is something to see before and after it. */
function Options({ children }: { children: React.ReactNode }) {
  const isPlacedRef = React.useRef(false)
  const place = ({ currentTarget: list, target }: React.FocusEvent<HTMLElement>) => {
    if (isPlacedRef.current || target.role !== 'option') return
    isPlacedRef.current = true
    const { offsetTop, offsetHeight } = target as HTMLElement
    list.scrollTop = Math.round((offsetTop - (list.clientHeight - offsetHeight) / 2) / offsetHeight) * offsetHeight
  }
  return (
    <SelectPrimitive.Viewport
      onFocus={place}
      // The list is gone once Enter has chosen. The page below must see that the key was not for it.
      onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
      className="relative p-1.5"
    >
      {children}
    </SelectPrimitive.Viewport>
  )
}

/** The button of a list in a form. */
export const SELECT_BUTTON = `key-cap key-press flex h-8 w-full items-center justify-between gap-2 rounded-md pr-2 pl-3 text-left text-sm text-foreground hover:bg-accent ${FOCUS_RING}`
