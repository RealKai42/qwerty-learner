import { languageShelves } from './shelves'
import { CHIP } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getShelfText } from '@/i18n/dictionary'
import { RadioGroup } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import IconUser from '~icons/tabler/user'
import IconWorld from '~icons/tabler/world'

/** What `LanguageSwitch` has for the dictionaries of the user, which can be of any language. */
export const OWN = 'own'

type LanguageSwitchProps = {
  /** The id of a language, or `OWN`. */
  value: string
  onChange: (value: string) => void
}

/** A key for each language, which stays down while the dictionaries below are of that language. */
export default function LanguageSwitch({ value, onChange }: LanguageSwitchProps) {
  const { t, i18n } = useTranslation()
  // Seven English names need all of the width, each as much as it is long.
  const isLong = i18n.language === 'en'
  const isPhone = useIsPhone()

  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onChange}
      aria-label={t('gallery.languages')}
      className="mb-4 flex items-start justify-between gap-4 phone:mb-3 phone:block"
    >
      <div
        className={`flex gap-2 lg:gap-4 phone:grid phone:grid-flow-col phone:gap-0 ${isLong ? 'phone:auto-cols-auto' : 'phone:auto-cols-fr'}`}
      >
        {languageShelves.map(({ id, name, shortName, letter }) => (
          <RadioGroup.Item key={id} value={id} className="group flex cursor-pointer flex-col items-center gap-1.5 focus:outline-hidden">
            <span
              aria-hidden
              lang={letter && id}
              className="lang-key flex h-11 w-13 items-center justify-center rounded-[9px] text-lg font-medium text-secondary-foreground phone:w-[calc(100%-4px)] phone:max-w-11"
            >
              {letter ?? <IconWorld className="h-5 w-5" />}
            </span>
            <span
              className={`text-[13px] leading-5 text-muted-foreground transition-colors group-hover:text-foreground group-data-[state=checked]:font-medium group-data-[state=checked]:text-foreground ${
                isLong ? 'phone:text-[11px] phone:tracking-tight' : ''
              }`}
            >
              {getShelfText((isPhone && shortName) || name)}
            </span>
          </RadioGroup.Item>
        ))}
      </div>
      {/* On a phone, this is at the end of the line of the title. */}
      {!isPhone && (
        <RadioGroup.Item value={OWN} className={`${CHIP} mt-1 flex h-9 items-center gap-1.5`}>
          <IconUser className="h-[18px] w-[18px]" aria-hidden />
          {t('gallery.myTab')}
        </RadioGroup.Item>
      )}
    </RadioGroup.Root>
  )
}
