import { Segmented } from '@/components/ui/segmented'
import { useIsPhone } from '@/hooks/useIsPhone'
import { Slider, Switch } from 'radix-ui'
import type { ReactNode } from 'react'

/** A titled list of settings, separated by thin lines. */
export function SettingGroup({ title, children }: { title?: string; children: ReactNode }) {
  // Below the title of the dialog, or right below the one of the page on a phone.
  const Heading = useIsPhone() ? 'h2' : 'h3'
  return (
    <section className="w-full text-left">
      {title && <Heading className="pb-1 text-[13px] font-medium text-muted-foreground">{title}</Heading>}
      <div className="divide-y divide-border">{children}</div>
    </section>
  )
}

/** The name of a setting on the left, and its control on the right. */
export function SettingRow({ label, description, children }: { label: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="relative flex min-h-12 items-center justify-between gap-6 py-2.5">
      <div>
        <p className="text-[15px] text-foreground phone:text-[17px]">{label}</p>
        {description && <p className="mt-0.5 text-[13px] leading-snug text-pretty text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  )
}

type SettingSwitchProps = {
  label: string
  description?: ReactNode
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

export function SettingSwitch({ label, description, checked, disabled, onChange }: SettingSwitchProps) {
  return (
    <SettingRow label={label} description={description}>
      <Switch.Root checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={label} className="switch-root">
        <Switch.Thumb className="switch-thumb" />
      </Switch.Root>
    </SettingRow>
  )
}

type SettingChoiceProps<T extends string> = {
  label: string
  description?: ReactNode
  options: { value: T; name: string; lang?: string }[]
  value: T
  onChange: (value: T) => void
}

/** Two or three options side by side. */
export function SettingChoice<T extends string>({ label, description, options, value, onChange }: SettingChoiceProps<T>) {
  return (
    <div className="py-2.5">
      {/* On a narrow phone, many options go under the name. */}
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-[15px] text-foreground phone:text-[17px]">{label}</p>
        <Segmented label={label} options={options} value={value} onChange={onChange} />
      </div>
      {/* Under both, because it would have little room beside the options. */}
      {description && <p className="mt-1.5 text-[13px] leading-snug text-pretty text-muted-foreground">{description}</p>}
    </div>
  )
}

type SettingSliderProps = {
  label: string
  value: number
  min?: number
  max: number
  step: number
  disabled?: boolean
  format: (value: number) => string
  onChange: (value: number) => void
}

export function SettingSlider({ label, value, format, onChange, ...range }: SettingSliderProps) {
  return (
    <SettingRow label={label}>
      <div className="flex shrink-0 items-center">
        <Slider.Root {...range} value={[value]} className="slider w-44! phone:w-[36vw]!" onValueChange={([newValue]) => onChange(newValue)}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label={label} />
        </Slider.Root>
        <span className={`w-14 text-right text-[13px] text-muted-foreground tabular-nums ${range.disabled ? 'opacity-40' : ''}`}>
          {format(value)}
        </span>
      </div>
    </SettingRow>
  )
}
