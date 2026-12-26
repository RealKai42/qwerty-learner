import { useMissedPractice } from '../hooks/useMissedPractice'
import { TypingDispatchContext, TypingStateActionType } from '../store'
import Sheet from '@/components/phone/Sheet'
import SheetChoice from '@/components/phone/SheetChoice'
import { PHONE_BUTTON } from '@/components/phone/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useListPractice } from '@/hooks/useListPractice'
import { getDictionaryName } from '@/i18n/dictionary'
import { useChapterPracticeCounts } from '@/pages/Gallery-N/hooks/useChapterPracticeCounts'
import { currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import range from '@/utils/range'
import { useAtom, useAtomValue } from 'jotai'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

/** Another chapter with one tap, and another dictionary with one more. */
export default function ChapterSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const dictionary = useAtomValue(currentDictInfoAtom)
  const { previous, goBack } = useListPractice()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={getDictionaryName(dictionary)}>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className={PHONE_BUTTON}
          onClick={() => {
            navigate('/gallery', { replace: true, state: nextPageState })
            onClose()
          }}
        >
          {t('phone.otherDictionary')}
        </button>
        {previous && (
          <button
            type="button"
            className={PHONE_BUTTON}
            onClick={() => {
              onClose()
              goBack()
            }}
          >
            <span className="truncate">{t('dailyReview.continue', { name: previous.name })}</span>
          </button>
        )}
        <Chapters onChoose={onClose} />
      </div>
    </Sheet>
  )
}

function Chapters({ onChoose }: { onChoose: () => void }) {
  const dictionary = useAtomValue(currentDictInfoAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const { isMissedPractice, leave } = useMissedPractice()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const practiceCounts = useChapterPracticeCounts(dictionary.id)
  if (isReviewMode || dictionary.id === DAILY_REVIEW_ID) return null
  // The chapters of a textbook have names.
  const hasNames = !!dictionary.sections
  return (
    <div className={`grid gap-2 ${hasNames ? 'grid-cols-1' : 'grid-cols-3'}`}>
      {range(0, dictionary.chapterCount, 1).map((chapter) => {
        const section = dictionary.sections?.[chapter]
        const isCurrent = chapter === currentChapter
        return (
          <SheetChoice
            key={chapter}
            isCurrent={isCurrent}
            isDone={!!practiceCounts?.get(chapter)}
            isWide={hasNames}
            // Only in a dictionary of the user, who has taken out all of its words.
            disabled={!!section && section.start === section.end}
            onClick={() => {
              onChoose()
              if (isCurrent && isMissedPractice) {
                leave()
                dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
              }
              setCurrentChapter(chapter)
            }}
          >
            {getChapterName(dictionary, chapter)}
          </SheetChoice>
        )
      })}
    </div>
  )
}
