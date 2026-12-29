import { activeDictationConfigAtom, currentDictIdAtom, hotkeyConfigAtom, missedPracticeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** Says at the start of a review, or of the extra practice of the missed words, why the word is hidden, and what to do about it. */
export default function ReviewNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const isDailyReview = useAtomValue(currentDictIdAtom) === DAILY_REVIEW_ID
  const { isOpen: isDictation, isListening } = useAtomValue(activeDictationConfigAtom)
  const { peek } = useAtomValue(hotkeyConfigAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  if (!(isDailyReview || isMissedPractice) || !isDictation || isListening) return null
  const texts = isMissedPractice ? 'missedPractice' : 'dailyReview'

  return (
    <p className={`pointer-events-none text-sm text-muted-foreground ${className}`}>
      {peek ? t(`${texts}.note`, { key: formatHotkey(peek) }) : t(`${texts}.noteWithoutHotkey`)}
    </p>
  )
}
