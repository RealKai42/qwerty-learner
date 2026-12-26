import Sheet from './Sheet'
import { FOCUS_RING } from '@/components/ui/styles'
import type { ReactNode } from 'react'
import IconCheck from '~icons/tabler/check'

type OptionSheetProps<T extends string> = {
  isOpen: boolean
  onClose: () => void
  title: string
  value: T
  options: readonly { value: T; name: string; detail?: string }[]
  onChange: (value: T) => void
  /** An extra control at the end of an option. */
  renderAction?: (value: T) => ReactNode
}

/** One of a few, each with the whole width for its name. */
export default function OptionSheet<T extends string>(props: OptionSheetProps<T>) {
  const { isOpen, onClose, title, value: current, options, onChange, renderAction } = props
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={title}>
      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {options.map(({ value, name, detail }) => (
          <li key={value} className="flex items-center gap-3">
            <button
              type="button"
              aria-pressed={value === current}
              className={`flex min-h-[3.25rem] min-w-0 flex-1 items-center gap-3 py-2 text-left ${FOCUS_RING}`}
              onClick={() => {
                onClose()
                if (value !== current) onChange(value)
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[17px]">{name}</span>
                {detail && <span className="block text-[13px] text-gray-500 dark:text-gray-400">{detail}</span>}
              </span>
              {value === current && <IconCheck className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-300" />}
            </button>
            {renderAction?.(value)}
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
