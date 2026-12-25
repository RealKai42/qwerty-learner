import { autoSaveDialogAtom } from './AutoSaveDialog'
import { TEXT_LINK } from '@/components/ui/styles'
import { folderStateAtom } from '@/utils/backup-folder'
import { countRecords } from '@/utils/db/count'
import { orFallback } from '@/utils/db/word-book'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'

/**
 * One quiet line for a browser without any records. The site can't tell a new user from one whose browser was
 * cleared, so it is there for both, and goes with the first word.
 */
export default function RestoreHint({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const openDialog = useSetAtom(autoSaveDialogAtom)
  const { status } = useAtomValue(folderStateAtom)
  const count = useLiveQuery(() => orFallback(countRecords, undefined), [])

  if (count !== 0 || status !== 'off') return null
  return (
    <p className={`text-[13px] text-gray-400 dark:text-gray-500 ${className}`}>
      {t('autoSave.hint')}{' '}
      <button
        type="button"
        className={`underline decoration-gray-300 underline-offset-4 dark:decoration-gray-600 ${TEXT_LINK}`}
        onClick={(event) => {
          // Typing goes on to the practice afterwards.
          event.currentTarget.blur()
          openDialog('restore')
        }}
      >
        {t('autoSave.hintLink')}
      </button>
    </p>
  )
}
