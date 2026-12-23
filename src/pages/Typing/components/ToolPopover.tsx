import Tooltip from '@/components/Tooltip'
import { PANEL, TOOL_BUTTON, TOOL_OFF, TOOL_ON } from '@/components/ui/styles'
import { classNames } from '@/utils'
import { Popover, Transition } from '@headlessui/react'
import type { ReactNode } from 'react'
import { Fragment } from 'react'

type ToolPopoverProps = {
  /** What the button does, for the tooltip and for screen readers. */
  label: string
  button: ReactNode
  isOn?: boolean
  children: ReactNode
}

/** A toolbar button that opens a small panel of settings. */
export default function ToolPopover({ label, button, isOn = false, children }: ToolPopoverProps) {
  return (
    <Popover className="relative">
      {({ open }) => (
        <>
          <Tooltip content={label} placement="bottom">
            <Popover.Button
              className={classNames(TOOL_BUTTON, isOn ? TOOL_ON : TOOL_OFF, open ? 'bg-gray-100 dark:bg-gray-800' : '')}
              // A focused button would take the next Space from the word.
              onFocus={(e) => e.target.blur()}
              aria-label={label}
            >
              {button}
            </Popover.Button>
          </Tooltip>
          <Transition
            as={Fragment}
            enter="transition ease-out duration-150"
            enterFrom="opacity-0 -translate-y-1"
            enterTo="opacity-100 translate-y-0"
            leave="transition ease-in duration-100"
            leaveFrom="opacity-100 translate-y-0"
            leaveTo="opacity-0 -translate-y-1"
          >
            <Popover.Panel className="absolute left-1/2 top-full z-30 mt-1.5 -translate-x-1/2">
              <div className={`${PANEL} w-72 select-none px-4 py-1.5`}>{children}</div>
            </Popover.Panel>
          </Transition>
        </>
      )}
    </Popover>
  )
}
