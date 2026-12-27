import { cn } from '@/utils/ui'
import { Progress as ProgressPrimitive } from 'radix-ui'

type ProgressProps = { label?: string; value: number; max?: number; className?: string }

export function Progress({ label, value, max = 100, className }: ProgressProps) {
  return (
    <ProgressPrimitive.Root
      aria-label={label}
      value={value}
      max={max}
      className={cn('h-1 flex-1 overflow-hidden rounded-full bg-border', className)}
    >
      <ProgressPrimitive.Indicator
        className="h-full rounded-full bg-primary transition-[width] duration-500 motion-reduce:transition-none"
        style={{ width: `${(value / max) * 100}%` }}
      />
    </ProgressPrimitive.Root>
  )
}
