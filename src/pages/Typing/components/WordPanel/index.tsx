import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import type { TypingState } from '../../store/type'
import ReviewNote from '../DailyReview/ReviewNote'
import PrevAndNextWord from '../PrevAndNextWord'
import Progress from '../Progress'
import SkippedNote from '../SkippedNote'
import Example from './components/Example'
import KeyboardNotice from './components/KeyboardNotice'
import Translation from './components/Translation'
import WordComponent from './components/Word'
import RestoreHint from '@/components/BackupFolder/RestoreHint'
import UndoToast from '@/components/UndoToast'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { useFadeOnChange } from '@/components/ui/motion'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { useActionHotkey, useHoldHotkey } from '@/hooks/useActionHotkey'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { useStableCallback } from '@/hooks/useStableCallback'
import {
  activeDictationConfigAtom,
  currentDictInfoAtom,
  isReviewModeAtom,
  isShowExampleAtom,
  isShowPrevAndNextWordAtom,
  loopWordConfigAtom,
  reviewModeInfoAtom,
} from '@/store'
import type { Word, WordWithIndex } from '@/typings'
import { removeKnownWord } from '@/utils/db/known-words'
import { changeReviewRecord } from '@/utils/db/review-record'
import { isControlChosenByKeyboard } from '@/utils/hotkeys'
import { usesTextArea } from '@/utils/inputMethod'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { memo, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const UNDO_DURATION = 6000

type WordPanelProps = {
  /** How many words of the chapter are left out, because the user knows them. */
  skippedCount: number
}

function WordPanel({ skippedCount }: WordPanelProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { practiceId, words, index, isTyping, isTransVisible, isShowSkip, hasStarted } = useContext(CurrentWordContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const isShowPrevAndNextWord = useAtomValue(isShowPrevAndNextWordAtom)
  const isWaitingForKeyboard = useNeedsKeyboard() && !isTyping
  const [wordComponentKey, setWordComponentKey] = useState(0)
  const [currentWordExerciseCount, setCurrentWordExerciseCount] = useState(0)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const { times: loopWordTimes } = useAtomValue(loopWordConfigAtom)
  // Looping the same word keeps this index. Skip, previous, and a new chapter do not.
  useEffect(() => {
    setCurrentWordExerciseCount(0)
  }, [index, words])
  const currentWord = words[index]
  const neighboursRef = useFadeOnChange<HTMLDivElement>(currentWord)
  const nextWord = words[index + 1] as Word | undefined

  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)

  usePreloadPronunciationSound(nextWord && getPronunciationText(nextWord, currentLanguage), nextWord?.notation, isTyping)

  const reloadCurrentWordComponent = useCallback(() => {
    setWordComponentKey((old) => old + 1)
  }, [])

  const updateReviewRecord = useCallback(
    (state: TypingState) => {
      const { index, words } = state.chapterData
      // A shuffled review would come back in another order, and the index would lead to another word.
      const order = words.map((word) => word.index)
      setReviewModeInfo((old) => ({
        ...old,
        reviewRecord: old.reviewRecord ? changeReviewRecord(old.reviewRecord, { index, order }) : undefined,
      }))
    },
    [setReviewModeInfo],
  )

  const onFinish = useCallback(() => {
    if (index < words.length - 1 || currentWordExerciseCount < loopWordTimes - 1) {
      // 用户完成当前单词
      if (currentWordExerciseCount < loopWordTimes - 1) {
        setCurrentWordExerciseCount((old) => old + 1)
        dispatch({ type: TypingStateActionType.LOOP_CURRENT_WORD })
        reloadCurrentWordComponent()
      } else {
        setCurrentWordExerciseCount(0)
        if (isReviewMode) {
          dispatch({
            type: TypingStateActionType.NEXT_WORD,
            payload: {
              updateReviewRecord,
            },
          })
        } else {
          dispatch({ type: TypingStateActionType.NEXT_WORD })
        }
      }
    } else {
      // 用户完成当前章节
      dispatch({ type: TypingStateActionType.FINISH_CHAPTER })
      if (isReviewMode) {
        setReviewModeInfo((old) => ({
          ...old,
          reviewRecord: old.reviewRecord ? changeReviewRecord(old.reviewRecord, { isFinished: true }) : undefined,
        }))
      }
    }
  }, [
    index,
    words.length,
    currentWordExerciseCount,
    loopWordTimes,
    dispatch,
    reloadCurrentWordComponent,
    isReviewMode,
    updateReviewRecord,
    setReviewModeInfo,
  ])

  const onSkipWord = useCallback(
    (type: 'prev' | 'next') => {
      dispatch({ type: TypingStateActionType.STEP_WORD, direction: type })
    },
    [dispatch],
  )

  const [marked, setMarked] = useState<{ word: Word; index: number; words: WordWithIndex[] }>()
  useEffect(() => {
    if (!marked) return
    const timer = window.setTimeout(() => setMarked(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [marked])

  const onMarkedKnown = useStableCallback((word: Word) => {
    // The word was saved in the background. The user may have gone on by now.
    if (word === currentWord) onSkipWord('next')
    setMarked({ word, index: words.indexOf(word as WordWithIndex), words })
    setIsExampleJustHidden(false)
  })

  const undoMarked = async () => {
    if (!marked) return
    setMarked(undefined)
    await removeKnownWord(marked.word, currentLanguage)
    if (marked.words === words && index === marked.index + 1) onSkipWord('prev')
  }

  const [isShowExample, setIsShowExample] = useAtom(isShowExampleAtom)
  const [isExampleJustHidden, setIsExampleJustHidden] = useState(false)
  useEffect(() => {
    if (!isExampleJustHidden) return
    const timer = window.setTimeout(() => setIsExampleJustHidden(false), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [isExampleJustHidden])

  const toggleExample = (isShown: boolean) => {
    setIsShowExample(isShown)
    setIsExampleJustHidden(!isShown)
    setMarked(undefined)
  }
  const hideExample = useStableCallback(() => toggleExample(false))

  // Without a keyboard, people still read through the words with the arrows, unless dictation hides them.
  // A text area starts from the start button instead.
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const canBrowse = isShowPrevAndNextWord && !isDictation && !usesTextArea(currentLanguage)
  const onBrowse = useCallback(() => dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true }), [dispatch])

  useActionHotkey('prevWord', () => onSkipWord('prev'))
  useActionHotkey('nextWord', () => onSkipWord('next'))

  const [isShowTranslation, setIsHoveringTranslation] = useState(false)

  const handleShowTranslation = useCallback((checked: boolean) => {
    setIsHoveringTranslation(checked)
  }, [])

  // In dictation, the answer can be shown before the first key too.
  useHoldHotkey('peek', handleShowTranslation, () => isTyping || (isDictation && !isControlChosenByKeyboard()))

  const shouldShowTranslation = useMemo(() => {
    return isShowTranslation || isTransVisible
  }, [isShowTranslation, isTransVisible])

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <div ref={neighboursRef} className="flex h-20 w-full shrink-0 grow-0 justify-between pl-16 pr-6 pt-5 lg:pl-24 lg:pr-10">
        {isShowPrevAndNextWord && isTyping && (
          <>
            <PrevAndNextWord type="prev" />
            <PrevAndNextWord type="next" />
          </>
        )}
      </div>
      <div className="flex w-full flex-grow flex-col items-center justify-center">
        {isWaitingForKeyboard && <KeyboardNotice onBrowse={canBrowse ? onBrowse : undefined} />}
        {currentWord && (
          <div className={isWaitingForKeyboard ? 'hidden' : 'relative flex w-full justify-center'}>
            {!isTyping && (
              <div className="absolute flex h-full w-full justify-center">
                <div className="z-10 flex w-full items-center bg-white/60 backdrop-blur-sm dark:bg-gray-900/60">
                  <p className="w-full select-none text-center text-lg text-gray-600 dark:text-gray-200">
                    {t(hasStarted ? 'practice.continue' : 'practice.start')}
                  </p>
                </div>
              </div>
            )}
            <div className="relative max-w-full px-12 lg:px-20 max-md:[&:lang(en)]:px-14">
              {/* The next practice can begin with the word on show. What was typed of it belongs to the one before. */}
              <WordComponent
                key={`${practiceId}-${wordComponentKey}`}
                word={currentWord}
                onFinish={onFinish}
                onMarkedKnown={onMarkedKnown}
              />
              <Translation
                word={currentWord}
                trans={currentWord.trans.join('；')}
                showTrans={shouldShowTranslation}
                onHoverChange={handleShowTranslation}
              />
              {isShowExample && (
                <Example
                  word={currentWord}
                  words={words}
                  showTrans={shouldShowTranslation}
                  isWordHidden={isDictation}
                  onHide={hideExample}
                />
              )}
            </div>
          </div>
        )}
      </div>
      <div className="flex h-12 shrink-0 items-start justify-center gap-3">
        {isShowSkip && (
          <button type="button" className={OUTLINE_BUTTON} onClick={() => dispatch({ type: TypingStateActionType.SKIP_WORD })}>
            {t('practice.skip')}
          </button>
        )}
        {/* The next word at the top can be long, so the notes for the start are down here. */}
        {index === 0 && !isShowSkip && !marked && !isExampleJustHidden && (
          <>
            {!isWaitingForKeyboard && <ReviewNote className="px-6 text-center" />}
            {skippedCount > 0 && <SkippedNote total={words.length + skippedCount} skippedCount={skippedCount} />}
            {!isTyping && !hasStarted && !isWaitingForKeyboard && <RestoreHint />}
          </>
        )}
        <div role="status" className="z-20">
          {marked && <UndoToast text={t('knownWords.added', { word: marked.word.name })} onUndo={undoMarked} />}
          {isExampleJustHidden && <UndoToast text={t('example.hidden')} onUndo={() => toggleExample(true)} />}
        </div>
      </div>
      <Progress className={`mb-6 mt-auto ${isTyping ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  )
}

export default memo(WordPanel)
