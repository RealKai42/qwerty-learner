import OptionSheet from '@/components/phone/OptionSheet'
import { SELECT_BUTTON, Select } from '@/components/ui/select'
import { useIsPhone } from '@/hooks/useIsPhone'
import { cn } from '@/utils/ui'
import type { ReactNode } from 'react'
import { useState } from 'react'
import IconChevronRight from '~icons/tabler/chevron-right'
import IconSelector from '~icons/tabler/selector'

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
        className="-my-2 -mr-1.5 flex min-h-11 min-w-0 shrink-0 items-center gap-0.5 text-[17px] text-muted-foreground before:absolute before:inset-0"
        onClick={() => setIsOpen(true)}
      >
        {name}
        <IconChevronRight className="h-5 w-5 text-faint-foreground" />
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
    <div className={cn('shrink-0', className)}>
      <Select
        value={value}
        onChoose={(value) => onChange(value as T)}
        options={options.map(({ value, name }) => ({ value, content: name, text: name, action: renderAction?.(value) }))}
      >
        <button type="button" className={SELECT_BUTTON} aria-label={label}>
          <span className="truncate">{options.find((option) => option.value === value)?.name}</span>
          <IconSelector className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </Select>
    </div>
  )
}
