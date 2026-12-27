import { cn } from '@/utils/ui'
import { Checkbox as RadixCheckbox } from 'radix-ui'
import IconCheck from '~icons/tabler/check'

type CheckboxProps = { checked: boolean; onChange: (checked: boolean) => void; className?: string }

/** Goes in a `label` with its text. */
export function Checkbox({ checked, onChange, className }: CheckboxProps) {
  return (
    <RadixCheckbox.Root
      checked={checked}
      onCheckedChange={(checked) => onChange(checked === true)}
      className={cn(
        'flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-input-hover bg-background text-primary-foreground transition-colors hover:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary data-[state=checked]:bg-primary phone:h-5 phone:w-5',
        className,
      )}
    >
      <RadixCheckbox.Indicator className="animate-in duration-150 zoom-in-75 fade-in">
        <IconCheck className="h-3 w-3 stroke-3 phone:h-4 phone:w-4" aria-hidden />
      </RadixCheckbox.Indicator>
    </RadixCheckbox.Root>
  )
}
