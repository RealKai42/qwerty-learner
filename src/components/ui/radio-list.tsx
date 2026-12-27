import { RadioGroup } from 'radix-ui'
import { useId } from 'react'
import IconCheck from '~icons/tabler/check'

type RadioListProps<T extends string | number> = {
  title: string
  options: readonly { value: T; name: string }[]
  value: T
  onChange: (value: T) => void
}

/** One of a few, one below the other, with a check mark. */
export function RadioList<T extends string | number>({ title, options, value, onChange }: RadioListProps<T>) {
  const titleId = useId()
  return (
    <RadioGroup.Root
      value={`${value}`}
      onValueChange={(chosen) => {
        const option = options.find(({ value }) => `${value}` === chosen)
        if (option) onChange(option.value)
      }}
      aria-labelledby={titleId}
    >
      <p id={titleId} className="py-2 text-[13px] font-medium text-muted-foreground">
        {title}
      </p>
      {options.map(({ value, name }) => (
        <RadioGroup.Item
          key={value}
          value={`${value}`}
          className="-mx-2 flex h-9 w-[calc(100%+1rem)] items-center justify-between rounded-md px-2 text-left text-[15px] text-foreground transition-colors hover:bg-accent focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:bg-accent-press"
        >
          {name}
          <RadioGroup.Indicator>
            <IconCheck className="h-4 w-4 animate-in text-brand duration-150 fade-in-0 motion-safe:zoom-in-50" />
          </RadioGroup.Indicator>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
