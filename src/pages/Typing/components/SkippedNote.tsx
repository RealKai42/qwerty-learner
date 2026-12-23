import { TEXT_LINK } from '@/components/ui/styles'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

type SkippedNoteProps = {
  total: number
  skippedCount: number
  className?: string
}

/** Says that a chapter is shorter because of the known words, and leads to them. */
export default function SkippedNote({ total, skippedCount, className = '' }: SkippedNoteProps) {
  const { t } = useTranslation()
  return (
    <Link to="/known-words" className={`text-sm text-gray-500 dark:text-gray-400 ${TEXT_LINK} ${className}`}>
      {t('knownWords.skipped', { total, skipped: skippedCount })}
    </Link>
  )
}
