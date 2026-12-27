import { FOCUS_RING } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { countRecords } from '@/utils/db/count'
import { orFallback } from '@/utils/db/word-book'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

/** For a phone without records. Those of a computer, and of the site in another browser, do not come on their own. */
export default function ImportHint({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const state = useNextPageState()
  const count = useLiveQuery(() => orFallback(countRecords, undefined), [])
  if (count !== 0) return null
  return (
    <p className={`text-sm text-gray-500 dark:text-gray-400 ${className}`}>
      {t('phone.recordsStay')}
      <button
        type="button"
        onClick={() => navigate('/settings#data', { state })}
        className={`-my-3 inline-flex h-11 items-center rounded-sm px-1.5 font-medium text-indigo-600 dark:text-indigo-300 ${FOCUS_RING}`}
      >
        {t('phone.importBackup')}
      </button>
    </p>
  )
}
