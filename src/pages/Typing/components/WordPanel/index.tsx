import { AnswerEnding } from '../../answerEnding'
import { UNDO_DURATION, useMarkedWord } from '../../hooks/useMarkedWord'
import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import ReviewNote from '../DailyReview/ReviewNote'
import PrevAndNextWord from '../PrevAndNextWord'
import Progress from '../Progress'
import SkippedNote from '../SkippedNote'
import ClickToStart from './components/ClickToStart'
import Example, { StudyNotesPeek } from './components/Example'
import type { WordUpdateAction } from './components/InputHandler'
import KeyboardNotice from './components/KeyboardNotice'
import Translation from './components/Translation'
import WordComponent from './components/Word'
import RestoreHint from '@/components/BackupFolder/RestoreHint'
import UndoToast from '@/components/UndoToast'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { Button } from '@/components/ui/button'
import { useFadeOnChange } from '@/components/ui/motion'
import { useActionHotkey, useHoldHotkey } from '@/hooks/useActionHotkey'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { useStableCallback } from '@/hooks/useStableCallback'
import { getOwnDict } from '@/hooks/useWordAccent'
import {
  activeDictationConfigAtom,
  chapterReviewAtom,
  currentDictInfoAtom,
  isIgnoreCaseAtom,
  isShowAnswerOnHoverAtom,
  isShowExampleAtom,
  isShowKeyboardAtom,
  isShowPrevAndNextWordAtom,
  isShowingFingersAtom,
  loopWordConfigAtom,
  pronunciationIsOpenAtom,
} from '@/store'
import type { Word } from '@/typings'
import { getMeaning } from '@/utils/examAnswers'
import { needsAllRows } from '@/utils/fingers'
import { isControlChosenByKeyboard } from '@/utils/hotkeys'
import { usesTextArea } from '@/utils/inputMethod'
import { getPlainWord } from '@/utils/writtenWord'
import { useAtom, useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The same height for a short and a long sentence, as far as the window has the room, so that the keyboard stays where it is. */
const ABOVE_KEYBOARD =
  'group/keyboard flex w-full flex-col items-center justify-center min-h-[min(22rem,100vh-502px-var(--more-rows)*42px)] [@media(max-height:800px)]:min-h-[min(22rem,100vh-476px-var(--more-rows)*38px)] [@media(min-height:681px)_and_(max-height:740px)]:min-h-[min(22rem,100vh-428px-var(--more-rows)*32px)]! [@media(max-height:680px)]:min-h-[min(22rem,100vh-416px-var(--more-rows)*28px-var(--taller-keys)*12px)]!'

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
  /** Below the word and its example, where the keyboard of the language stands. */
  const [keyboardPlace, setKeyboardPlace] = useState<HTMLElement | null>(null)
  const [currentWordExerciseCount, setCurrentWordExerciseCount] = useState(0)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const isShowKeyboard = useAtomValue(isShowKeyboardAtom)
  const isShowingFingers = useAtomValue(isShowingFingersAtom)
  const hasKeyboard = isShowingFingers || ((currentLanguage === 'ko' || currentLanguage === 'ru') && isShowKeyboard)
  // For all words of the chapter, so that the keyboard keeps its size.
  const isIgnoreCase = useAtomValue(isIgnoreCaseAtom)
  const isFullKeyboard = useMemo(
    () => isShowingFingers && words.some(({ name }) => needsAllRows(name, isIgnoreCase)),
    [isShowingFingers, words, isIgnoreCase],
  )
  const isReviewing = useAtomValue(chapterReviewAtom) !== null
  const loopConfig = useAtomValue(loopWordConfigAtom)
  // A word that was just typed shows nothing about the memory.
  const loopWordTimes = isReviewing ? 1 : loopConfig.times
  // Looping the same word keeps this index. Skip, previous, and a new chapter do not.
  useEffect(() => {
    setCurrentWordExerciseCount(0)
  }, [index, words])
  const currentWord = words[index]
  const neighboursRef = useFadeOnChange<HTMLDivElement>(currentWord)
  const nextWord = words[index + 1] as Word | undefined

  usePreloadPronunciationSound(nextWord && getPronunciationText(nextWord, currentLanguage), nextWord?.notation, isTyping, {
    dict: getOwnDict(nextWord),
  })

  const typeLetterRef = useRef<(action: WordUpdateAction) => void>()
  const [answerEnding] = useState(() => new AnswerEnding<WordUpdateAction>())
  const isGoingOnRef = useRef(false)
  // The word was chosen, and does not come after the one that was typed.
  useLayoutEffect(() => {
    if (!isGoingOnRef.current) answerEnding.clear()
    isGoingOnRef.current = false
  }, [answerEnding, words, index])
  const reloadCurrentWordComponent = useCallback(() => {
    setWordComponentKey((old) => old + 1)
  }, [])

  const onFinish = useCallback(() => {
    if (index < words.length - 1 || currentWordExerciseCount < loopWordTimes - 1) {
      // 用户完成当前单词
      if (currentWordExerciseCount < loopWordTimes - 1) {
        setCurrentWordExerciseCount((old) => old + 1)
        dispatch({ type: TypingStateActionType.LOOP_CURRENT_WORD })
        reloadCurrentWordComponent()
      } else {
        setCurrentWordExerciseCount(0)
        isGoingOnRef.current = true
        dispatch({ type: TypingStateActionType.NEXT_WORD })
      }
    } else {
      // 用户完成当前章节
      dispatch({ type: TypingStateActionType.FINISH_CHAPTER })
    }
  }, [index, words.length, currentWordExerciseCount, loopWordTimes, dispatch, reloadCurrentWordComponent])

  const onSkipWord = useCallback(
    (type: 'prev' | 'next') => {
      dispatch({ type: TypingStateActionType.STEP_WORD, direction: type })
    },
    [dispatch],
  )

  const { markedWord, onMarkedKnown: noteMarked, undoMarked, forgetMarked } = useMarkedWord(onSkipWord)
  const onMarkedKnown = useStableCallback((word: Word) => {
    noteMarked(word)
    setIsExampleJustHidden(false)
  })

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
    forgetMarked()
  }
  const hideExample = useStableCallback(() => toggleExample(false))

  // Without a keyboard, people still read through the words with the arrows, unless dictation hides them.
  // A text area starts from the start button instead.
  const { isOpen: isDictation, isListening } = useAtomValue(activeDictationConfigAtom)
  const canBrowse = isShowPrevAndNextWord && !isDictation && !usesTextArea(currentLanguage)
  const start = useCallback(() => dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true }), [dispatch])

  useActionHotkey('prevWord', () => onSkipWord('prev'))
  useActionHotkey('nextWord', () => onSkipWord('next'))

  const [isShowTranslation, setIsHoveringTranslation] = useState(false)

  const handleShowTranslation = useCallback((checked: boolean) => {
    setIsHoveringTranslation(checked)
  }, [])

  // The key shows all there is about the word: the answer, the meaning and how the word is used. That is for the word it was
  // pressed for. When it is still held after the last letter, the next word keeps its sentence and its notes to itself.
  const isHeldRef = useRef(false)
  const [peekedWord, setPeekedWord] = useState<Word>()
  const handlePeek = useStableCallback((isHeld: boolean) => {
    setIsHoveringTranslation(isHeld)
    // A held key repeats.
    if (isHeld === isHeldRef.current) return
    isHeldRef.current = isHeld
    setPeekedWord(isHeld ? currentWord : undefined)
  })
  const isShowAnswerOnHover = useAtomValue(isShowAnswerOnHoverAtom)
  const isPeeking = peekedWord !== undefined && peekedWord === currentWord && (!isDictation || isShowAnswerOnHover)

  // The pointer can rest on the hint while the user types on. The next word must not come with its notes, or give itself away.
  const [isOnHint, setIsOnHint] = useState(false)
  useEffect(() => setIsOnHint(false), [currentWord, isDictation])
  const isLooking = isPeeking || (isOnHint && !isDictation)

  // In dictation, the answer can be shown before the first key too.
  useHoldHotkey('peek', handlePeek, () => isTyping || (isDictation && !isControlChosenByKeyboard()))

  // While the user listens, the meaning comes with the end of the word, or as a help after a mistake.
  const [explainedWord, setExplainedWord] = useState<Word>()
  useLayoutEffect(() => setExplainedWord(undefined), [index, wordComponentKey, isListening])
  const isSoundOpen = useAtomValue(pronunciationIsOpenAtom)
  useLayoutEffect(() => () => answerEnding.clear(), [answerEnding, isListening, isDictation])
  const [answeredWord, setAnsweredWord] = useState<Word>()
  useLayoutEffect(() => setAnsweredWord(undefined), [index, wordComponentKey, isListening])
  const isAnswerHidden = isDictation && answeredWord !== currentWord && isSoundOpen
  const shouldShowTranslation = isShowTranslation || (isListening ? explainedWord === currentWord : isTransVisible)

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <div
        ref={neighboursRef}
        className={`flex h-20 w-full shrink-0 grow-0 justify-between pt-5 pr-6 pl-16 lg:pr-10 lg:pl-24 ${
          hasKeyboard ? '[@media(max-height:640px)]:h-14 [@media(max-height:640px)]:pt-1' : ''
        }`}
      >
        {isShowPrevAndNextWord && isTyping && (
          <>
            <PrevAndNextWord type="prev" />
            <PrevAndNextWord type="next" />
          </>
        )}
      </div>
      <div className="flex w-full grow flex-col items-center justify-center">
        <div
          data-keyboard={hasKeyboard || undefined}
          className={hasKeyboard ? ABOVE_KEYBOARD : 'contents'}
          style={{ '--more-rows': isFullKeyboard ? 1 : 0, '--taller-keys': isShowingFingers ? 0 : 1 } as CSSProperties}
        >
          {isWaitingForKeyboard && <KeyboardNotice onBrowse={canBrowse ? start : undefined} />}
          {currentWord && (
            <div className={isWaitingForKeyboard ? 'hidden' : 'relative flex w-full justify-center'}>
              <ClickToStart
                isTyping={isTyping}
                text={t(hasStarted ? 'practice.continue' : isListening ? 'listening.start' : 'practice.start')}
                onStart={start}
              />
              <div className="relative max-w-full px-12 lg:px-20 max-md:[&:lang(en)]:px-14">
                {/* The next practice can begin with the word on show. What was typed of it belongs to the one before. */}
                <WordComponent
                  key={`${practiceId}-${wordComponentKey}`}
                  word={currentWord}
                  willRepeat={currentWordExerciseCount < loopWordTimes - 1}
                  onFinish={onFinish}
                  typeLetterRef={typeLetterRef}
                  answerEnding={answerEnding}
                  onMarkedKnown={onMarkedKnown}
                  onMeaningDue={setExplainedWord}
                  onAnswerShown={setAnsweredWord}
                  keyboardPlace={keyboardPlace}
                  isFullKeyboard={isFullKeyboard}
                />
                <Translation
                  word={currentWord}
                  trans={getMeaning(currentWord, currentLanguage, isAnswerHidden)}
                  showTrans={shouldShowTranslation}
                  onHoverChange={handleShowTranslation}
                />
                {isShowExample && !isListening && (
                  <Example
                    word={currentWord}
                    words={words}
                    showTrans={shouldShowTranslation}
                    isWordHidden={isDictation && !isPeeking}
                    onHide={hideExample}
                    onLook={setIsOnHint}
                  />
                )}
                <StudyNotesPeek word={currentWord} isOpen={isLooking} />
              </div>
            </div>
          )}
        </div>
        {!isWaitingForKeyboard && (
          <div
            ref={setKeyboardPlace}
            className="not-empty:mt-10 [@media(max-height:740px)]:not-empty:mt-2! [@media(max-height:800px)]:not-empty:mt-4"
          />
        )}
      </div>
      <div className={`flex h-12 shrink-0 items-start justify-center gap-3 ${hasKeyboard ? '[@media(max-height:740px)]:pt-2' : ''}`}>
        {isShowSkip && (
          <Button type="button" variant="outline" onClick={() => dispatch({ type: TypingStateActionType.SKIP_WORD })}>
            {t('practice.skip')}
          </Button>
        )}
        {/* The next word at the top can be long, so the notes for the start are down here. */}
        {index === 0 && !isShowSkip && !markedWord && !isExampleJustHidden && (
          <>
            {!isWaitingForKeyboard && <ReviewNote className="px-6 text-center" />}
            {skippedCount > 0 && <SkippedNote total={words.length + skippedCount} skippedCount={skippedCount} />}
            {!isTyping && !hasStarted && !isWaitingForKeyboard && <RestoreHint />}
          </>
        )}
        {/* A little higher than this row, so that it does not stand on the progress bar. In a low window, the notes
 or the keyboard need the place. */}
        <div
          role="status"
          className={`z-20 -translate-y-4 ${hasKeyboard ? '[@media(max-height:740px)]:-translate-y-2! [@media(max-height:900px)]:translate-y-0' : ''} ${isLooking ? '[@media(max-height:760px)]:invisible' : ''}`}
        >
          {markedWord && (
            <UndoToast text={t('knownWords.added', { word: getPlainWord(markedWord, currentLanguage) })} onUndo={undoMarked} />
          )}
          {isExampleJustHidden && <UndoToast text={t('example.hidden')} onUndo={() => toggleExample(true)} />}
        </div>
      </div>
      <Progress className={`mt-auto mb-6 ${isTyping ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  )
}

export default memo(WordPanel)
