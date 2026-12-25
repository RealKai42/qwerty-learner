import { useMissedPractice } from '../../hooks/useMissedPractice'
import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import BackToDictionaryButton from '@/components/BackToDictionaryButton'
import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useListPractice } from '@/hooks/useListPractice'
import { getDictionaryNameParts } from '@/i18n/dictionary'
import { currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { getChapterName } from '@/utils'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import range from '@/utils/range'
import { Listbox, Transition } from '@headlessui/react'
import { useAtom, useAtomValue } from 'jotai'
import type { MutableRefObject } from 'react'
import { Fragment, useContext, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-gray-800 dark:text-gray-100`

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
  const nextPageState = useNextPageState()

  const { isMissedPractice, leave: leaveMissedPractice } = useMissedPractice()

  const chooseChapter = (chapter: number) => {
    setCurrentChapter(chapter)
    if (chapter === currentChapter && isMissedPractice) {
      leaveMissedPractice()
      dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: wasTypingRef.current })
      return
    }
    if (!wasTypingRef.current) return
    if (chapter === currentChapter) dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
    else shouldResumeRef.current = true
  }

  // The words of the new chapter arrive a moment later. Going on before that would read the old word aloud again.
  const words = status?.words
  useEffect(() => {
    if (!shouldResumeRef.current || !words?.length) return
    shouldResumeRef.current = false
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
  }, [words, dispatch])

  return (
    <div className="flex min-w-0 items-center">
      <Tooltip content={t('header.switchDictionary')} placement="bottom" className="min-w-0">
        <NavLink className={CHIP} to="/gallery" state={nextPageState}>
          <span className="flex min-w-0 max-w-[9rem] whitespace-pre lg:max-w-[16rem]">
            <span className="min-w-0 truncate">{set}</span>
            {volume && <span className="shrink-0">{volume}</span>}
            {note && <span className="hidden min-w-0 shrink-[99] truncate md:block">{note}</span>}
          </span>
          {isReviewMode && <span className="shrink-0">{t('header.reviewMode')}</span>}
          <IconChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-gray-400 md:block" />
        </NavLink>
      </Tooltip>
      {previous && <BackToDictionaryButton name={previous.name} shortText={t('dailyReview.back')} onClick={goBack} />}
      {!isReviewMode && !isDailyReview && (
        <Tooltip content={t('header.switchChapter')} placement="bottom" className="shrink-0">
          <Listbox value={currentChapter} onChange={chooseChapter}>
            {({ open }) => (
              <>
                {open && <PausePractice wasTypingRef={wasTypingRef} />}
                {/* A focused button would take the next Space or Enter from the practice. */}
                <Listbox.Button onFocus={(e: React.FocusEvent<HTMLButtonElement>) => blurUnlessTabbed(e.target)} className={CHIP}>
                  <span>{getChapterName(currentDictInfo, currentChapter)}</span>
                  <IconChevronDown className="hidden h-3.5 w-3.5 text-gray-400 md:block" />
                </Listbox.Button>
                <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
                  <Listbox.Options className={`listbox-options chapter-options z-30 ${currentDictInfo.sections ? 'w-48' : 'w-32'}`}>
                    {range(0, chapterCount, 1).map((index) => (
                      <Listbox.Option
                        key={index}
                        value={index}
                        disabled={isEmptyChapter(index)}
                        className={isEmptyChapter(index) ? 'opacity-40' : ''}
                      >
                        {({ selected }) => (
                          <div className="group flex cursor-pointer items-center justify-between">
                            {selected ? (
                              <span className="listbox-options-icon">
                                <IconCheck className="focus:outline-none" />
                              </span>
                            ) : null}
                            <span>{getChapterName(currentDictInfo, index)}</span>
                          </div>
                        )}
                      </Listbox.Option>
                    ))}
                  </Listbox.Options>
                </Transition>
              </>
            )}
          </Listbox>
        </Tooltip>
      )}
    </div>
  )
}

/** The open list takes the keyboard: a number finds a chapter there, and is not typed into the word. */
function PausePractice({ wasTypingRef }: { wasTypingRef: MutableRefObject<boolean> }) {
  const dispatch = useContext(TypingDispatchContext)
  const status = useContext(PracticeStatusContext)
  useEffect(() => {
    wasTypingRef.current = status?.isTyping ?? false
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    // Only the state at the opening counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}
