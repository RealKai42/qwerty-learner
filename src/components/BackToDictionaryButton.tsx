import { GHOST_BUTTON } from '@/components/ui/styles'
import { useTranslation } from 'react-i18next'

type BackToDictionaryButtonProps = {
  name: string
  /** In a narrow window, in place of the name. */
  shortText?: string
  onClick: () => void
}

/** Leaves the practice of a word list. The names of some dictionaries and chapters are long. */
export default function BackToDictionaryButton({ name, shortText, onClick }: BackToDictionaryButtonProps) {
  const { t } = useTranslation()
  const text = t('wordBook.backTo', { name })
  return (
    <button type="button" className={`min-w-0 ${GHOST_BUTTON}`} title={text} aria-label={text} onClick={onClick}>
      <span className={`max-w-[16rem] truncate ${shortText ? 'hidden lg:inline' : ''}`}>{text}</span>
      {shortText && <span className="lg:hidden">{shortText}</span>}
    </button>
  )
}
