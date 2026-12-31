import { useLeaveExtraPractice } from '../../hooks/useMissedPractice'
import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import BackToDictionaryButton from '@/components/BackToDictionaryButton'
import ListButton from '@/components/ListButton'
import Tooltip from '@/components/Tooltip'
import { Select } from '@/components/ui/select'
import { TOOL_BUTTON, TOOL_ICON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useListPractice } from '@/hooks/useListPractice'
import { getDictionaryNameParts } from '@/i18n/dictionary'
import { chapterReviewAtom, currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import range from '@/utils/range'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import IconGallery from '~icons/tabler/books'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-foreground`

export const DictChapterButton = () => {
  const { t } = useTranslation()
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const dispatch = useContext(TypingDispatchContext)
  const status = useContext(PracticeStatusContext)
  const wasTypingRef = useRef(false)
  const shouldResumeRef = useRef(false)
  const chapterCount = currentDictInfo.chapterCount
  // Only in a dictionary of the user, who has taken out all of its words.
  const isEmptyChapter = (index: number) => {
    const section = currentDictInfo.sections?.[index]
    return !!section && section.start === section.end
  }
  const { set, volume, note } = getDictionaryNameParts(currentDictInfo)
  const isDailyReview = currentDictInfo.id === DAILY_REVIEW_ID
  const { previous, goBack } = useListPractice()
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const isReviewing = useAtomValue(chapterReviewAtom) !== null
  const nextPageState = useNextPageState()

  const leaveExtraPractice = useLeaveExtraPractice()

  const chooseChapter = (chapter: number) => {
    setCurrentChapter(chapter)
    if (chapter === currentChapter && leaveExtraPractice) {
      leaveExtraPractice()
      dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: wasTypingRef.current })
      return
    }
    if (!wasTypingRef.current) return
    if (chapter === currentChapter) dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
    else shouldResumeRef.current = true
  }

  /** The open list takes the keyboard: a number finds a chapter there, and is not typed into the word. */
  const onOpenChapters = (isOpen: boolean) => {
    if (!isOpen) return
    wasTypingRef.current = status?.isTyping ?? false
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }

  // The words of the new chapter arrive a moment later. Going on before that would read the old word aloud again.
  // A layout effect, so that the new words are never on show with the practice paused: Enter would then pause it again.
  const words = status?.words
  useLayoutEffect(() => {
    if (!shouldResumeRef.current || !words?.length) return
    shouldResumeRef.current = false
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
  }, [words, dispatch])

  return (
    <div className="flex min-w-0 items-center">
      <Tooltip content={t('header.switchDictionary')} placement="bottom" className="min-w-0">
        <NavLink className={CHIP} to="/gallery" state={nextPageState}>
          {/* The same as in the sidebar. A narrower window needs the space for the name. */}
          <IconGallery
            className={`${TOOL_ICON} hidden shrink-0 text-muted-foreground xl:block xl:[&:lang(en)]:hidden 2xl:[&:lang(en)]:block`}
          />
          <span className="flex max-w-36 min-w-0 whitespace-pre lg:max-w-[16rem]">
            <span className="min-w-0 truncate">{set}</span>
            {volume && <span className="shrink-0">{volume}</span>}
            {note && <span className="hidden min-w-0 shrink-99 truncate md:block">{note}</span>}
          </span>
          {isReviewMode && <span className="shrink-0">{t('header.reviewMode')}</span>}
          <IconChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-faint-foreground md:block" />
        </NavLink>
      </Tooltip>
      {previous && <BackToDictionaryButton name={previous.name} shortText={t('dailyReview.back')} onClick={goBack} />}
      {!isReviewMode && !isDailyReview && (
        <Select
          value={`${currentChapter}`}
          onChoose={(value) => chooseChapter(Number(value))}
          onOpenChange={onOpenChapters}
          className={currentDictInfo.sections ? 'w-52' : 'w-36'}
          options={range(0, chapterCount, 1).map((index) => ({
            value: `${index}`,
            content: <span className="truncate">{getChapterName(currentDictInfo, index)}</span>,
            // Typing its number finds a chapter.
            text: currentDictInfo.sections ? getChapterName(currentDictInfo, index) : `${index + 1}`,
            disabled: isEmptyChapter(index),
          }))}
        >
          <ListButton tooltip={t('header.switchChapter')}>
            {getChapterName(currentDictInfo, currentChapter)}
            {isReviewing && `${t('common.comma')}${t('autoReview.part')}`}
          </ListButton>
        </Select>
      )}
    </div>
  )
}
