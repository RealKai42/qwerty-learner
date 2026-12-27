import { useIndicator } from '@/components/ui/indicator'
import { FOCUS_RING } from '@/components/ui/styles'
import { cn } from '@/utils/ui'
import { RadioGroup } from 'radix-ui'

type SegmentedProps<T extends string> = {
  label: string
  options: readonly { value: T; name: string; lang?: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Two or three options side by side in a groove. A key cap lies on the chosen one, and slides to the next. */
export function Segmented<T extends string>({ label, options, value, onChange, className }: SegmentedProps<T>) {
  const [ref, place] = useIndicator<HTMLDivElement>(value)
  return (
    <RadioGroup.Root
      ref={ref}
      value={value}
      onValueChange={(value) => onChange(value as T)}
      aria-label={label}
      className={cn('relative flex shrink-0 gap-0.5 rounded-lg bg-muted p-0.5', className)}
    >
      <span
        aria-hidden
        style={place}
        className="absolute rounded-md bg-white shadow-[0_1px_2px_var(--shadow-far),0_0_0_0.5px_var(--shadow-near)] motion-reduce:transition-none! dark:bg-gray-600"
      />
      {options.map(({ value, name, lang }) => (
        <RadioGroup.Item
          key={value}
          value={value}
          lang={lang}
          className={`relative cursor-pointer rounded-md px-3 py-1 text-sm whitespace-nowrap text-secondary-foreground transition-colors hover:text-foreground data-[state=checked]:text-foreground ${FOCUS_RING}`}
        >
          {name}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
