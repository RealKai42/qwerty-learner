import { activeDictationConfigAtom, currentDictIdAtom, hotkeyConfigAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** Says at the start of a review why the word is hidden, and what to do about it. */
export default function ReviewNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const isDailyReview = useAtomValue(currentDictIdAtom) === DAILY_REVIEW_ID
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const { peek } = useAtomValue(hotkeyConfigAtom)
  if (!isDailyReview || !isDictation) return null

  return (
    <p className={`pointer-events-none text-sm text-gray-500 dark:text-gray-400 ${className}`}>
      {peek ? t('dailyReview.note', { key: formatHotkey(peek) }) : t('dailyReview.noteWithoutHotkey')}
    </p>
  )
}
