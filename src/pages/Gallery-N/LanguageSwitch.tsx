import type { LanguageShelves } from './shelves'
import { languageShelves } from './shelves'
import { CHIP } from '@/components/ui/styles'
import { useIsPhone } from '@/hooks/useIsPhone'
import { getShelfText } from '@/i18n/dictionary'
import { RadioGroup } from 'radix-ui'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconUp from '~icons/tabler/chevron-up'
import IconDots from '~icons/tabler/dots'
import IconUser from '~icons/tabler/user'
import IconWorld from '~icons/tabler/world'

/** What `LanguageSwitch` has for the dictionaries of the user, which can be of any language. */
export const OWN = 'own'

/** The most keys that have room beside each other on a phone. With more languages, the last of them is 更多. */
const KEYS_IN_LINE = 7
const hasMore = languageShelves.length > KEYS_IN_LINE

const COLUMN = 'group flex cursor-pointer flex-col items-center gap-1.5 focus:outline-hidden'
const KEY =
  'lang-key flex h-11 w-13 items-center justify-center rounded-[9px] font-medium text-secondary-foreground phone:w-[calc(100%-4px)] phone:max-w-11 phone:min-w-[30px]'
const NAME =
  'text-[13px] leading-5 whitespace-nowrap text-muted-foreground transition-colors group-hover:text-foreground group-data-[state=checked]:font-medium group-data-[state=checked]:text-foreground'

/** On a computer, two lines of six until all of the keys have room in one, beside 我的词库. */
const TWO_LINES = `-ml-1.5 grid grid-cols-[repeat(6,64px)] gap-y-4 ${
  languageShelves.length > 8 ? 'min-[940px]:ml-0 min-[940px]:flex' : 'min-[760px]:ml-0 min-[760px]:flex'
}`
const ONE_LINE_GAPS =
  languageShelves.length > 8
    ? { zh: 'min-[940px]:gap-x-2.5 lg:gap-x-4', en: 'min-[940px]:gap-x-1 lg:gap-x-2.5' }
    : { zh: 'min-[760px]:gap-x-2.5 lg:gap-x-4', en: 'min-[760px]:gap-x-2.5' }

type LanguageSwitchProps = {
  /** The id of a language, or `OWN`. */
  value: string
  onChange: (value: string) => void
}

/** A key for each language, which stays down while the dictionaries below are of that language. */
export default function LanguageSwitch({ value, onChange }: LanguageSwitchProps) {
  const { t, i18n } = useTranslation()
  const isEnglish = i18n.language === 'en'
  const isPhone = useIsPhone()

  const nameClass = `${NAME} ${isEnglish ? 'phone:text-[11px] phone:tracking-tight max-[350px]:phone:text-[10px]' : ''}`
  const renderKey = ({ id, name, shortName, letter }: LanguageShelves) => (
    <RadioGroup.Item key={id} value={id} className={COLUMN}>
      <span aria-hidden lang={letter && id} className={`${KEY} ${letter && letter.length > 1 ? 'text-base' : 'text-lg'}`}>
        {letter ?? <IconWorld className="h-5 w-5" />}
      </span>
      <span className={nameClass}>{getShelfText((isPhone && shortName) || name)}</span>
    </RadioGroup.Item>
  )

  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onChange}
      aria-label={t('gallery.languages')}
      className="mb-4 flex items-start justify-between gap-4 phone:mb-3 phone:block"
    >
      {isPhone ? (
        <PhoneKeys value={value} isEnglish={isEnglish} nameClass={nameClass} renderKey={renderKey} />
      ) : (
        <>
          <div className={hasMore ? `${TWO_LINES} ${isEnglish ? ONE_LINE_GAPS.en : ONE_LINE_GAPS.zh}` : 'flex gap-2 lg:gap-4'}>
            {languageShelves.map(renderKey)}
          </div>
          {/* On a phone, this is at the end of the line of the title. */}
          <RadioGroup.Item value={OWN} className={`${CHIP} mt-1 flex h-9 shrink-0 items-center gap-1.5`}>
            <IconUser className="h-[18px] w-[18px]" aria-hidden />
            {t('gallery.myTab')}
          </RadioGroup.Item>
        </>
      )}
    </RadioGroup.Root>
  )
}

type PhoneKeysProps = {
  value: string
  isEnglish: boolean
  nameClass: string
  renderKey: (language: LanguageShelves) => React.ReactNode
}

/** One line of keys, and a second one that 更多 opens. */
function PhoneKeys({ value, isEnglish, nameClass, renderKey }: PhoneKeysProps) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const secondLineId = useId()

  let line = hasMore ? languageShelves.slice(0, KEYS_IN_LINE - 1) : languageShelves
  const chosen = languageShelves.find(({ id }) => id === value)
  // While the second line is closed, its chosen language has the last place of the first one, so that it is always on show.
  if (!isOpen && chosen && !line.includes(chosen)) line = [...line.slice(0, -1), chosen]

  return (
    <>
      {/* English names need all of the width, each as much as it is long. */}
      <div className={`grid grid-flow-col ${isEnglish ? 'auto-cols-auto' : 'auto-cols-fr'}`}>
        {line.map(renderKey)}
        {hasMore && (
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={secondLineId}
            onClick={() => setIsOpen(!isOpen)}
            className={`more-languages ${COLUMN}`}
          >
            <span aria-hidden className={KEY}>
              {isOpen ? <IconUp className="h-5 w-5" /> : <IconDots className="h-5 w-5" />}
            </span>
            <span className={nameClass}>{t(isOpen ? 'gallery.fewerLanguages' : 'gallery.moreLanguages')}</span>
          </button>
        )}
      </div>
      {hasMore && (
        <div id={secondLineId} data-open={isOpen} className="language-line">
          <div>
            <div className={`grid pt-3.5 ${isEnglish ? 'grid-cols-5' : 'grid-cols-7'}`}>
              {languageShelves.filter((language) => !line.includes(language)).map(renderKey)}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
