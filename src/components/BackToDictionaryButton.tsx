import { GHOST_BUTTON } from '@/components/ui/styles'
import { useTranslation } from 'react-i18next'

/** Leaves the practice of a word list. The names of some dictionaries and chapters are long. */
export default function BackToDictionaryButton({ name, onClick }: { name: string; onClick: () => void }) {
  const { t } = useTranslation()
  const text = t('wordBook.backTo', { name })
  return (
    <button type="button" className={`min-w-0 ${GHOST_BUTTON}`} title={text} onClick={onClick}>
      <span className="max-w-[16rem] truncate">{text}</span>
    </button>
  )
}
