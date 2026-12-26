import { classNames } from '@/utils'
import { Listbox, Transition } from '@headlessui/react'
import type { ReactNode } from 'react'
import { Fragment } from 'react'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'

type SelectBoxProps<T extends string> = {
  label: string
  value: T
  options: readonly { value: T; name: string }[]
  onChange: (value: T) => void
  className?: string
  /** An extra control at the end of an option. */
  renderAction?: (value: T) => ReactNode
}

export default function SelectBox<T extends string>({
  label,
  value,
  options,
  onChange,
  className = 'w-32',
  renderAction,
}: SelectBoxProps<T>) {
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
