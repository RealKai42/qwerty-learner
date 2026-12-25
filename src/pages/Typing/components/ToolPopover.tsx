import { TypingDispatchContext, TypingStateActionType } from '../store'
import Tooltip from '@/components/Tooltip'
import { PANEL, TOOL_BUTTON, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { classNames } from '@/utils'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { Popover, Transition } from '@headlessui/react'
import type { ReactNode } from 'react'
import { Fragment, useContext, useEffect } from 'react'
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
  return (
    <Popover className="relative">
      {({ open, close }) => (
        <>
          <Tooltip content={label} placement="bottom">
            <Popover.Button
              className={classNames(
                TOOL_BUTTON,
                isOn ? TOOL_ON : TOOL_OFF,
                open ? 'bg-gray-100 dark:bg-gray-800' : '',
                buttonClassName ?? '',
              )}
              // A focused button would take the next Space from the word.
              onFocus={(e) => blurUnlessTabbed(e.currentTarget)}
              aria-label={label}
            >
              {button}
            </Popover.Button>
          </Tooltip>
          {open && <PanelKeyboard onClose={close} />}
          <Transition
            as={Fragment}
            enter="transition ease-out duration-150"
            enterFrom="opacity-0 motion-safe:-translate-y-1"
            enterTo="opacity-100 translate-y-0"
            leave="transition ease-in duration-100"
            leaveFrom="opacity-100 translate-y-0"
            leaveTo="opacity-0 motion-safe:-translate-y-1"
          >
            <Popover.Panel
              role="dialog"
              aria-label={label}
              className={`absolute top-full z-30 mt-1.5 ${align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}
            >
              <div className={`${PANEL} w-72 select-none px-4 py-1.5`}>{children}</div>
            </Popover.Panel>
          </Transition>
        </>
      )}
    </Popover>
  )
}

/** The panel takes the keyboard: the practice pauses, and Escape closes the panel wherever the focus is. */
function PanelKeyboard({ onClose }: { onClose: () => void }) {
  const dispatch = useContext(TypingDispatchContext)
  useEffect(() => {
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }, [dispatch])
  useHotkeys('esc', () => onClose(), { enableOnFormTags: true })
  return null
}
