import OptionSheet from '@/components/phone/OptionSheet'
import { useIsPhone } from '@/hooks/useIsPhone'
import { classNames } from '@/utils'
import { Listbox, Transition } from '@headlessui/react'
import type { ReactNode } from 'react'
import { Fragment, useState } from 'react'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'
import IconChevronRight from '~icons/tabler/chevron-right'

type SelectBoxProps<T extends string> = {
  label: string
  value: T
  options: readonly { value: T; name: string }[]
  onChange: (value: T) => void
  className?: string
  /** An extra control at the end of an option. */
  renderAction?: (value: T) => ReactNode
}

export default function SelectBox<T extends string>(props: SelectBoxProps<T>) {
  return useIsPhone() ? <PhoneSelect {...props} /> : <ComputerSelect {...props} />
}

/** The choice at the end of its row, which opens the others. The whole row is the button. */
function PhoneSelect<T extends string>({ label, value, options, onChange, renderAction }: SelectBoxProps<T>) {
  const [isOpen, setIsOpen] = useState(false)
  const name = options.find((option) => option.value === value)?.name
  return (
    <>
      <button
        type="button"
        aria-label={`${label} ${name}`}
        className="-my-2 -mr-1.5 flex min-h-[2.75rem] min-w-0 shrink-0 items-center gap-0.5 text-[17px] text-gray-500 before:absolute before:inset-0 dark:text-gray-400"
        onClick={() => setIsOpen(true)}
      >
        {name}
        <IconChevronRight className="h-5 w-5 text-gray-400" />
      </button>
      <OptionSheet
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title={label}
        value={value}
        options={options}
        onChange={onChange}
        renderAction={renderAction}
      />
    </>
  )
}

function ComputerSelect<T extends string>({ label, value, options, onChange, className = 'w-32', renderAction }: SelectBoxProps<T>) {
  return (
    <Listbox value={value} onChange={onChange}>
      <div className={classNames('relative shrink-0', className)}>
        <Listbox.Button className="listbox-button" aria-label={label}>
          <span>{options.find((option) => option.value === value)?.name}</span>
          <span>
            <IconChevronDown />
          </span>
        </Listbox.Button>
        <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
          <Listbox.Options className="listbox-options right-0 z-10">
            {options.map((option) => (
              <Listbox.Option key={option.value} value={option.value}>
                {({ selected }) => (
                  <div className="group flex items-center justify-between">
                    <span>{option.name}</span>
                    {selected && (
                      <span className="listbox-options-icon">
                        <IconCheck />
                      </span>
                    )}
                    {renderAction?.(option.value)}
                  </div>
                )}
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </Transition>
      </div>
    </Listbox>
  )
}
