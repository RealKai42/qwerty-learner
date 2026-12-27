import { TypingDispatchContext, TypingStateActionType } from '../store'
import Tooltip from '@/components/Tooltip'
import { focusAtFirst } from '@/components/ui/dialog'
import { GROW } from '@/components/ui/menu'
import { PANEL, TOOL_BUTTON, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { classNames } from '@/utils'
import { blurUnlessTabbed, returnFocusIfTabbed } from '@/utils/hotkeys'
import { Popover } from 'radix-ui'
import type { ReactNode } from 'react'
import { useContext, useEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

type ToolPopoverProps = {
  /** What the button does, for the tooltip and for screen readers. */
  label: string
  button: ReactNode
  isOn?: boolean
  buttonClassName?: string
  /** 'end' is for a button at the end of the toolbar, where a centered panel would leave the window. */
  align?: 'center' | 'end'
  children: ReactNode
}

/** A toolbar button that opens a small panel of settings. */
export default function ToolPopover({ label, button, isOn = false, buttonClassName, align = 'center', children }: ToolPopoverProps) {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip content={label} placement="bottom">
        <Popover.Trigger
          ref={triggerRef}
          className={classNames(TOOL_BUTTON, isOn ? TOOL_ON : TOOL_OFF, isOpen ? 'bg-accent' : '', buttonClassName ?? '')}
          // A focused button would take the next Space from the word.
          onFocus={(e) => blurUnlessTabbed(e.currentTarget)}
          aria-label={label}
        >
          {button}
        </Popover.Trigger>
      </Tooltip>
      {isOpen && <PanelKeyboard onClose={() => setIsOpen(false)} />}
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          // The panel has the focus, and Tab goes on from there. A switch would take the next Space.
          onOpenAutoFocus={(event) => focusAtFirst(event, 'window')}
          onCloseAutoFocus={(event) => returnFocusIfTabbed(event, triggerRef.current)}
          className={`${PANEL} ${GROW} z-40 w-72 px-4 py-1.5 select-none focus:outline-hidden`}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** The panel takes the keyboard: the practice pauses, and Escape closes the panel wherever the focus is. */
function PanelKeyboard({ onClose }: { onClose: () => void }) {
  const dispatch = useContext(TypingDispatchContext)
  useEffect(() => {
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }, [dispatch])
  // A list that is open in the panel has taken the key for itself.
  useHotkeys('esc', (event) => !event.defaultPrevented && onClose(), { enableOnFormTags: true })
  return null
}
