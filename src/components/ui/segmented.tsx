import { useIndicator } from '@/components/ui/indicator'
import { FOCUS_RING } from '@/components/ui/styles'
import { isControlChosenByKeyboard } from '@/utils/hotkeys'
import { cn } from '@/utils/ui'
import { RadioGroup } from 'radix-ui'
import type { MouseEvent } from 'react'

type SegmentedProps<T extends string> = {
  label: string
  options: readonly { value: T; name: string; lang?: string }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'default'
  className?: string
}

/** A click is no wish to go on with the arrow keys here. They scroll the page again, and Enter is for the page or the dialog. */
function giveFocusBack({ currentTarget, detail }: MouseEvent<HTMLElement>) {
  if (detail === 0 || isControlChosenByKeyboard()) return
  const around = currentTarget.parentElement?.closest<HTMLElement>('[tabindex]')
  if (around) around.focus({ preventScroll: true })
  else if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

/** Two or three options side by side in a groove. A key cap lies on the chosen one, and slides to the next. */
export function Segmented<T extends string>({ label, options, value, onChange, size = 'default', className }: SegmentedProps<T>) {
  const [ref, place] = useIndicator<HTMLDivElement>(value)
  return (
    <RadioGroup.Root
      ref={ref}
      value={value}
      onValueChange={(value) => onChange(value as T)}
      onClick={giveFocusBack}
      aria-label={label}
      className={cn(
        // On a phone, the groove looks lower than what a finger can touch.
        'relative flex shrink-0 gap-0.5 rounded-lg bg-muted p-0.5 phone:-my-1.5 phone:bg-transparent phone:py-0 phone:before:absolute phone:before:inset-x-0 phone:before:inset-y-1 phone:before:rounded-lg phone:before:bg-muted',
        className,
      )}
    >
      <span aria-hidden style={place} className="absolute motion-reduce:transition-none! phone:py-1.5">
        <span className="block h-full rounded-md bg-segment shadow-[0_1px_2px_var(--shadow-far),0_0_0_0.5px_var(--shadow-near)]" />
      </span>
      {options.map(({ value, name, lang }) => (
        <RadioGroup.Item
          key={value}
          value={value}
          lang={lang}
          className={`relative cursor-pointer rounded-md whitespace-nowrap ${size === 'sm' ? 'px-2.5 py-0.5 text-[13px]' : 'px-3 py-1 text-sm phone:h-11 phone:px-4 phone:text-[15px]'} text-secondary-foreground transition-colors hover:text-foreground active:text-foreground data-[state=checked]:text-foreground ${FOCUS_RING}`}
        >
          {name}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
