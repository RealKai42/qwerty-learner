import { RadioGroup, Switch } from '@headlessui/react'
import * as Slider from '@radix-ui/react-slider'
import type { ReactNode } from 'react'

/** A titled list of settings, separated by thin lines. */
export function SettingGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="w-full text-left">
      {title && <h4 className="pb-1 text-[13px] font-medium text-gray-500 dark:text-gray-400">{title}</h4>}
      <div className="divide-y divide-gray-200 dark:divide-gray-700">{children}</div>
    </section>
  )
}

/** The name of a setting on the left, and its control on the right. */
export function SettingRow({ label, description, children }: { label: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="relative flex min-h-[3rem] items-center justify-between gap-6 py-2.5">
      <div>
        <p className="text-[15px] text-gray-800 phone:text-[17px] dark:text-gray-100">{label}</p>
        {description && <p className="mt-0.5 text-[13px] leading-snug text-gray-500 dark:text-gray-400">{description}</p>}
      </div>
      {children}
    </div>
  )
}

type SettingSwitchProps = {
  label: string
  description?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
}

export function SettingSwitch({ label, description, checked, onChange }: SettingSwitchProps) {
  return (
    <SettingRow label={label} description={description}>
      <Switch checked={checked} onChange={onChange} aria-label={label} className="switch-root">
        <span aria-hidden="true" className="switch-thumb" />
      </Switch>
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
      <div className="flex min-h-[1.75rem] items-center justify-between gap-4">
        <p className="text-[15px] text-gray-800 phone:text-[17px] dark:text-gray-100">{label}</p>
        <RadioGroup
          value={value}
          onChange={onChange}
          aria-label={label}
          className="flex shrink-0 gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-700"
        >
          {options.map(({ value, name, lang }) => (
            <RadioGroup.Option
              key={value}
              value={value}
              lang={lang}
              className="cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-sm text-gray-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ui-checked:bg-white ui-checked:font-medium ui-checked:text-gray-900 ui-checked:shadow-sm dark:text-gray-300 dark:ui-checked:bg-gray-600 dark:ui-checked:text-white"
            >
              {name}
            </RadioGroup.Option>
          ))}
        </RadioGroup>
      </div>
      {/* Under both, because it would have little room beside the options. */}
      {description && <p className="mt-1.5 text-[13px] leading-snug text-gray-500 dark:text-gray-400">{description}</p>}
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
        <Slider.Root {...range} value={[value]} className="slider !w-44 phone:!w-[36vw]" onValueChange={([newValue]) => onChange(newValue)}>
          <Slider.Track>
            <Slider.Range />
          </Slider.Track>
          <Slider.Thumb aria-label={label} />
        </Slider.Root>
        <span className={`w-14 text-right text-[13px] tabular-nums text-gray-500 dark:text-gray-400 ${range.disabled ? 'opacity-40' : ''}`}>
          {format(value)}
        </span>
      </div>
    </SettingRow>
  )
}
