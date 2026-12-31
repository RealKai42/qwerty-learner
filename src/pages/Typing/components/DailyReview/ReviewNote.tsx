import {
  activeDictationConfigAtom,
  chapterReviewAtom,
  currentChapterAtom,
  currentDictInfoAtom,
  hotkeyConfigAtom,
  isReviewingListAtom,
  missedPracticeAtom,
} from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** Says at the start of a review, or of the extra practice of the missed words, why the word is hidden, and what to do about it. */
export default function ReviewNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const isReviewingList = useAtomValue(isReviewingListAtom)
  const { isOpen: isDictation, isListening } = useAtomValue(activeDictationConfigAtom)
  const { peek } = useAtomValue(hotkeyConfigAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const chapterReview = useAtomValue(chapterReviewAtom)
  const dictionary = useAtomValue(currentDictInfoAtom)
  const chapter = useAtomValue(currentChapterAtom)
  if (chapterReview) {
    const total = chapterReview.words.length
    return (
      <p role="status" className={`pointer-events-none text-sm text-muted-foreground ${className}`}>
        <span className="text-secondary-foreground">
          {t(chapterReview.earlierCount > 0 ? 'autoReview.note' : 'autoReview.noteMissed', {
            name: getChapterName(dictionary, chapter),
            total,
          })}
        </span>{' '}
        {isDictation && (peek ? t('autoReview.peek', { key: formatHotkey(peek) }) : t('autoReview.peekWithoutHotkey'))}
      </p>
    )
  }
  if (!(isReviewingList || isMissedPractice) || !isDictation || isListening) return null
  // Only the review of today is where the words come back.
  const texts = isMissedPractice || dictionary.id !== DAILY_REVIEW_ID ? 'missedPractice' : 'dailyReview'

  return (
    <p className={`pointer-events-none text-sm text-muted-foreground ${className}`}>
      {peek ? t(`${texts}.note`, { key: formatHotkey(peek) }) : t(`${texts}.noteWithoutHotkey`)}
    </p>
  )
}
