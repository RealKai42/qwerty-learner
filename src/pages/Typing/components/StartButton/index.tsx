import { useSkippedChapters } from '../../hooks/useKnownChapters'
import { useMovedOn } from '../../hooks/useMovedOn'
import { useRepeatChapter } from '../../hooks/useRepeatChapter'
import { PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import type { TypingState } from '../../store/type'
import UndoToast from '@/components/UndoToast'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { PANEL } from '@/components/ui/styles'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { useStableCallback } from '@/hooks/useStableCallback'
import {
  chapterReviewAtom,
  currentChapterAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  missedPracticeAtom,
  randomConfigAtom,
} from '@/store'
import { isKeyForControl, isKeyTaken } from '@/utils/hotkeys'
import { usesTextArea } from '@/utils/inputMethod'
import { useAtomValue } from 'jotai'
import { useCallback, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'

const UNDO_DURATION = 6000

type StartButtonProps = {
  isLoading: boolean
  /** Read when the chapter starts over. The numbers in it change all the time. */
  getState: () => TypingState
  /** The word that the chapter goes on with, when the user has come back from another chapter. */
  resumedIndex: number | undefined
}

export default function StartButton({ isLoading, getState, resumedIndex }: StartButtonProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping, isFinished, words } = useContext(PracticeStatusContext)!
  const [beforeRestart, setBeforeRestart] = useState<TypingState>()
  const currentDictId = useAtomValue(currentDictIdAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const isReviewing = useAtomValue(chapterReviewAtom) !== null
  const randomConfig = useAtomValue(randomConfigAtom)
  const repeatChapter = useRepeatChapter()
  const { language } = useAtomValue(currentDictInfoAtom)
  const needsKeyboard = useNeedsKeyboard()
  // A tap cannot start words that only a keyboard can type. A text area may still open the on-screen keyboard.
  const isWaitingForKeyboard = needsKeyboard && !isTyping && !usesTextArea(language)
  // Until the words are here, a tap would be lost without a sign.
  const isDisabled = isLoading || isWaitingForKeyboard
  const label = t(isTyping ? 'start.pause' : 'start.start')

  const onToggleIsTyping = useCallback(() => {
    !isLoading && dispatch({ type: TypingStateActionType.TOGGLE_IS_TYPING })
  }, [isLoading, dispatch])

  const onClickRestart = useCallback(() => {
    const state = getState()
    if (state.timerData.time > 0 || state.chapterData.index > 0) setBeforeRestart(state)
    repeatChapter(randomConfig.isOpen)
  }, [repeatChapter, randomConfig.isOpen, getState])

  useEffect(() => {
    if (!beforeRestart) return
    const timer = window.setTimeout(() => setBeforeRestart(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [beforeRestart])

  // Another chapter has its own words, and the old progress does not belong to it. The missed words and the whole chapter are not the same either.
  // A layout effect, so that it is never on show for them, not even for a moment.
  useLayoutEffect(() => setBeforeRestart(undefined), [currentDictId, currentChapter, isFinished, isMissedPractice, isReviewing])

  const [isResumeShown, setIsResumeShown] = useState(false)
  useEffect(() => {
    setIsResumeShown(resumedIndex !== undefined)
    if (resumedIndex === undefined) return
    const timer = window.setTimeout(() => setIsResumeShown(false), UNDO_DURATION)
    return () => window.clearTimeout(timer)
    // The same word can be the place in two chapters.
  }, [resumedIndex, currentDictId, currentChapter])

  const skippedChapters = useSkippedChapters()
  const movedOn = useMovedOn()
  const hasMovedOn = movedOn !== undefined
  const [isMovedOnShown, setIsMovedOnShown] = useState(true)
  useEffect(() => {
    if (!hasMovedOn) return
    const timer = window.setTimeout(() => setIsMovedOnShown(false), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [hasMovedOn])

  const undoRestart = () => {
    if (!beforeRestart) return
    dispatch({ type: TypingStateActionType.RESTORE_CHAPTER, state: beforeRestart })
    setBeforeRestart(undefined)
  }

  const isIgnored = useStableCallback((event: KeyboardEvent) => isKeyTaken(event) || (!isTyping && isKeyForControl(event)))
  // The result screen owns Enter once the chapter is finished.
  useHotkeys(
    'enter',
    onToggleIsTyping,
    {
      enabled: !isFinished,
      enableOnFormTags: true,
      preventDefault: true,
      ignoreEventWhen: isIgnored,
    },
    [onToggleIsTyping],
  )

  return (
    <>
      <div className="group relative">
        <Button
          variant={isTyping ? 'secondary' : 'default'}
          className="w-16 max-[700px]:w-14 max-[700px]:px-1"
          type="button"
          disabled={isDisabled}
          onClick={(e) => {
            onToggleIsTyping()
            e.currentTarget.blur()
          }}
          aria-label={label}
        >
          {label}
        </Button>
        {/* Restart also starts practice, so the panel waits with the button. The padding joins the panel to the button, so that the pointer can move between them. */}
        {!isDisabled && (
          <div className="invisible absolute top-full right-0 z-30 pt-1.5 opacity-0 transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
            <div className={`${PANEL} w-36 p-1.5 text-sm`}>
              <p className="flex items-center justify-between px-2.5 py-1.5 text-muted-foreground">
                <span>{label}</span>
                <Kbd>Enter</Kbd>
              </p>
              <button
                className="flex h-9 w-full items-center rounded-md px-2.5 text-foreground transition-colors hover:bg-accent focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring active:bg-accent-press"
                type="button"
                onClick={(e) => {
                  onClickRestart()
                  e.currentTarget.blur()
                }}
              >
                {t('start.restart')}
              </button>
            </div>
          </div>
        )}
      </div>
      <div role="status" className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center">
        {movedOn && isMovedOnShown && !beforeRestart && !isLoading && !isFinished && (
          <UndoToast text={movedOn.text} action={movedOn.back?.text} onUndo={movedOn.back?.goBack} />
        )}
        {isResumeShown &&
          !movedOn &&
          !beforeRestart &&
          !isLoading &&
          !isFinished &&
          resumedIndex !== undefined &&
          resumedIndex < words.length && (
            <UndoToast
              text={t('start.resumed', { number: resumedIndex + 1 })}
              action={t('start.fromBeginning')}
              onUndo={() => {
                setIsResumeShown(false)
                onClickRestart()
              }}
            />
          )}
        {skippedChapters && !beforeRestart && !isLoading && (
          <UndoToast text={skippedChapters.text} action={t('autoReview.practiceAnyway')} onUndo={skippedChapters.goBack} />
        )}
        {beforeRestart && !isFinished && <UndoToast text={t('start.restarted')} onUndo={undoRestart} />}
      </div>
    </>
  )
}
