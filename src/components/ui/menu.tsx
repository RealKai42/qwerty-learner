/* eslint-disable react/prop-types */
import { MENU_ITEM, PANEL } from '@/components/ui/styles'
import { cn } from '@/utils/ui'
import { DropdownMenu } from 'radix-ui'
import * as React from 'react'
import IconCheck from '~icons/tabler/check'

const Menu = DropdownMenu.Root
const MenuTrigger = DropdownMenu.Trigger
const MenuLabel = DropdownMenu.Label
const MenuRadioGroup = DropdownMenu.RadioGroup

/**
 * How a small panel opens: it grows out of its button. It closes at once, because the next key belongs to the practice, which
 * waits as long as a menu is on the page.
 */
export const GROW =
  'origin-(--radix-popper-transform-origin) ease-out data-[state=open]:animate-in data-[state=open]:duration-150 data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95'

const MenuContent = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof DropdownMenu.Content>>(function MenuContent(
  { className, ...props },
  ref,
) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content ref={ref} sideOffset={6} collisionPadding={8} className={cn(PANEL, GROW, 'z-50 p-1.5', className)} {...props} />
    </DropdownMenu.Portal>
  )
})

const MenuItem = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof DropdownMenu.Item>>(function MenuItem(
  { className, ...props },
  ref,
) {
  return <DropdownMenu.Item ref={ref} className={cn(MENU_ITEM, className)} {...props} />
})

const Check = () => (
  <DropdownMenu.ItemIndicator className="ml-auto">
    <IconCheck className="h-4 w-4 text-brand" />
  </DropdownMenu.ItemIndicator>
)

const MenuCheckboxItem = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof DropdownMenu.CheckboxItem>>(
  function MenuCheckboxItem({ className, children, ...props }, ref) {
    return (
      <DropdownMenu.CheckboxItem ref={ref} className={cn(MENU_ITEM, className)} {...props}>
        {children}
        <Check />
      </DropdownMenu.CheckboxItem>
    )
  },
)

const MenuRadioItem = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof DropdownMenu.RadioItem>>(
  function MenuRadioItem({ className, children, ...props }, ref) {
    return (
      <DropdownMenu.RadioItem ref={ref} className={cn(MENU_ITEM, className)} {...props}>
        {children}
        <Check />
      </DropdownMenu.RadioItem>
    )
  },
)

function MenuSeparator() {
  return <DropdownMenu.Separator className="mx-2.5 my-1.5 h-px bg-border" />
}

export { Menu, MenuCheckboxItem, MenuContent, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger }
