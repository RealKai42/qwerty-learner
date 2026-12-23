import { TypingContext, TypingStateActionType } from '../../store'
import type { TypingState } from '../../store/type'
import PrevAndNextWord from '../PrevAndNextWord'
import Progress from '../Progress'
import KeyboardNotice from './components/KeyboardNotice'
import Translation from './components/Translation'
import WordComponent from './components/Word'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { OUTLINE_BUTTON } from '@/components/ui/styles'
import { useActionHotkey, useHoldHotkey } from '@/hooks/useActionHotkey'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { currentDictInfoAtom, isReviewModeAtom, isShowPrevAndNextWordAtom, loopWordConfigAtom, reviewModeInfoAtom } from '@/store'
import type { Word } from '@/typings'
import { usesTextArea } from '@/utils/inputMethod'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function WordPanel() {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const isShowPrevAndNextWord = useAtomValue(isShowPrevAndNextWordAtom)
  const isWaitingForKeyboard = useNeedsKeyboard() && !state.isTyping
  const [wordComponentKey, setWordComponentKey] = useState(0)
  const [currentWordExerciseCount, setCurrentWordExerciseCount] = useState(0)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const { times: loopWordTimes } = useAtomValue(loopWordConfigAtom)
  // Looping the same word keeps this index. Skip, previous, and a new chapter do not.
  useEffect(() => {
    setCurrentWordExerciseCount(0)
  }, [state.chapterData.index, state.chapterData.words])
  const currentWord = state.chapterData.words[state.chapterData.index]
  const nextWord = state.chapterData.words[state.chapterData.index + 1] as Word | undefined

  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)

  usePreloadPronunciationSound(nextWord && getPronunciationText(nextWord, currentLanguage), nextWord?.notation, state.isTyping)

  const reloadCurrentWordComponent = useCallback(() => {
    setWordComponentKey((old) => old + 1)
  }, [])

  const updateReviewRecord = useCallback(
    (state: TypingState) => {
      setReviewModeInfo((old) => ({
        ...old,
        reviewRecord: old.reviewRecord ? { ...old.reviewRecord, index: state.chapterData.index } : undefined,
      }))
    },
    [setReviewModeInfo],
  )

  const onFinish = useCallback(() => {
    if (state.chapterData.index < state.chapterData.words.length - 1 || currentWordExerciseCount < loopWordTimes - 1) {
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
        setReviewModeInfo((old) => ({ ...old, reviewRecord: old.reviewRecord ? { ...old.reviewRecord, isFinished: true } : undefined }))
      }
    }
  }, [
    state.chapterData.index,
    state.chapterData.words.length,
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

  // Without a keyboard, people still read through the words with the arrows. A text area starts from the start button instead.
  const canBrowse = isShowPrevAndNextWord && !usesTextArea(currentLanguage)
  const onBrowse = useCallback(() => dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true }), [dispatch])

  useActionHotkey('prevWord', () => onSkipWord('prev'))
  useActionHotkey('nextWord', () => onSkipWord('next'))

  const [isShowTranslation, setIsHoveringTranslation] = useState(false)

  const handleShowTranslation = useCallback((checked: boolean) => {
    setIsHoveringTranslation(checked)
  }, [])

  useHoldHotkey('peek', handleShowTranslation)

  const shouldShowTranslation = useMemo(() => {
    return isShowTranslation || state.isTransVisible
  }, [isShowTranslation, state.isTransVisible])

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <div className="flex h-20 w-full shrink-0 grow-0 justify-between px-6 pt-5 lg:px-10">
        {isShowPrevAndNextWord && state.isTyping && (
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
            {!state.isTyping && (
              <div className="absolute flex h-full w-full justify-center">
                <div className="z-10 flex w-full items-center bg-white/60 backdrop-blur-sm dark:bg-gray-900/60">
                  <p className="w-full select-none text-center text-lg text-gray-600 dark:text-gray-200">
                    {t(state.timerData.time || state.chapterData.index > 0 ? 'practice.continue' : 'practice.start')}
                  </p>
                </div>
              </div>
            )}
            <div className="relative max-w-full px-12">
              <WordComponent word={currentWord} onFinish={onFinish} key={wordComponentKey} />
              <Translation
                trans={currentWord.trans.join('；')}
                showTrans={shouldShowTranslation}
                onMouseEnter={() => handleShowTranslation(true)}
                onMouseLeave={() => handleShowTranslation(false)}
              />
            </div>
          </div>
        )}
      </div>
      <div className="flex h-12 shrink-0 items-start justify-center">
        {state.isShowSkip && (
          <button type="button" className={OUTLINE_BUTTON} onClick={() => dispatch({ type: TypingStateActionType.SKIP_WORD })}>
            {t('practice.skip')}
          </button>
        )}
      </div>
      <Progress className={`mb-6 mt-auto ${state.isTyping ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  )
}
