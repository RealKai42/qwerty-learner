import { AnswerEnding } from '../answerEnding'
import { canBeExtraLetter, noteWordEnd, takeExtraLetter } from '../extraLetters'
import { useSkippedChapters } from '../hooks/useKnownChapters'
import { useMarkedWord } from '../hooks/useMarkedWord'
import { useMovedOn } from '../hooks/useMovedOn'
import { useLetterTip } from '../letterTip'
import { ANSWER_PAUSE, MISTAKES_TO_MEANING, useLateSound, useListeningRepeat } from '../listening'
import { isReviewJustStarted } from '../reviewStart'
import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../store'
import { AfterPaint } from './AfterPaint'
import ChapterNumbers from './ChapterNumbers'
import type { Press } from './Fingers'
import Keyboard from './Keyboard'
import type { KeyboardRef } from './Keyboard'
import Neighbours from './Neighbours'
import PhoneHeader from './PhoneHeader'
import PhoneNotation, { fitNotation } from './PhoneNotation'
import PhoneSound from './PhoneSound'
import type { PhoneSoundRef } from './PhoneSound'
import PhoneWord from './PhoneWord'
import TodaysReview from './TodaysReview'
import WordButtons from './WordButtons'
import WordDetails from './WordDetails'
import type { TypeResult } from './WordTyping'
import { createRhythm } from './WordTyping'
import { allowSound, useCanPlaySound } from './allowSound'
import { usePhoneKeyboard } from './usePhoneKeyboard'
import { useWordAttempts } from './useWordAttempt'
import type { WordAttempt } from './useWordAttempt'
import { NOTATION, useWordTop } from './useWordTop'
import UndoToast from '@/components/UndoToast'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { useIsLow, useIsShort, useIsTight, useIsTooLow } from '@/components/phone/useIsLow'
import { defaultFontSizeConfig } from '@/constants'
import useKeySounds from '@/hooks/useKeySounds'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { useStableCallback } from '@/hooks/useStableCallback'
import { getOwnDict } from '@/hooks/useWordAccent'
import {
  activeDictationConfigAtom,
  chapterReviewAtom,
  currentDictInfoAtom,
  fontSizeConfigAtom,
  isLetterCountHiddenAtom,
  isReviewingListAtom,
  isShowExampleAtom,
  keySoundsConfigAtom,
  loopWordConfigAtom,
  missedPracticeAtom,
  pronunciationConfigAtom,
  pronunciationIsOpenAtom,
} from '@/store'
import { hasPeekedOnPhoneAtom } from '@/store/phoneAtom'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import type { Word } from '@/typings'
import { SHORT_ANSWER_BREAK, findAnswer, getKeyEndings, isExamAnswer } from '@/utils/examAnswers'
import { HANGUL_KEYS } from '@/utils/hangul'
import { hasLatinAccents } from '@/utils/letterKeys'
import { getPlainWord, getWrittenWord, hasOwnWriting, isWritingHidden } from '@/utils/writtenWord'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'

/** How long a wrong letter is on show, in milliseconds. */
const WRONG_TIME = 260
/** A finger that only brushes the word did not ask for the answer, in milliseconds. */
const PEEK_DELAY = 150

/** On its side, a phone has room for a smaller word only. */
const LOW_WORD_SCALE = 0.8
const TIGHT_WORD_SCALE = 0.6

/** The part of the width that the written word may take beside the letters to type. */
const MAX_BESIDE = 0.5

/** The sizes that a user sets for a computer can be too much for a phone. */
const toScale = (scale: number) => Math.min(1.4, Math.max(0.7, scale))

type PhonePracticeProps = {
  /** The word that the practice goes on with after a break. */
  resumedIndex: number | undefined
}

/** The practice on a phone: the word right above the keys of this page. The chapter, the records and the results are the ones of the computer. */
export default function PhonePractice({ resumedIndex }: PhonePracticeProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { practiceId, words, index, isTyping, isFinished, isTransVisible } = useContext(CurrentWordContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const { isOpen: isDictation, type: dictationType, isListening } = useAtomValue(activeDictationConfigAtom)
  const dictation = isDictation ? dictationType : undefined
  const { id: reviewedListId, language } = useAtomValue(currentDictInfoAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const isReviewingList = useAtomValue(isReviewingListAtom)
  const hasReviewNote = isDictation && !isListening && (isReviewingList || isMissedPractice)
  const chapterReview = useAtomValue(chapterReviewAtom)
  const loopConfig = useAtomValue(loopWordConfigAtom)
  const loopTimes = chapterReview ? 1 : loopConfig.times
  const { isAutoPlayInDictation, isAutoPlayAfterMistake } = useAtomValue(pronunciationConfigAtom)
  const { isOpen: isKeySoundOpen, isOpenClickSound } = useAtomValue(keySoundsConfigAtom)
  const [playKeySound, playWrongSound, playRightSound] = useKeySounds()
  const { foreignFont, translateFont } = useAtomValue(fontSizeConfigAtom)
  const isSoundOpen = useAtomValue(pronunciationIsOpenAtom)
  const canPlaySound = useCanPlaySound()
  const canAutoPlay = isTyping && canPlaySound && (isListening || isAutoPlayInDictation || !isDictation)
  const isLetterCountHidden = useAtomValue(isLetterCountHiddenAtom)
  const soundRef = useRef<PhoneSoundRef>(null)
  const isLow = useIsLow()
  const isTight = useIsTight()
  const hasNotation = hasOwnWriting(language)
  const isShort = useIsShort() && hasNotation
  const wordScale =
    toScale(foreignFont / defaultFontSizeConfig.foreignFont) * (isTight ? TIGHT_WORD_SCALE : isLow || isShort ? LOW_WORD_SCALE : 1)
  const textScale = toScale(translateFont / defaultFontSizeConfig.translateFont)
  const wordAreaRef = useRef<HTMLDivElement>(null)
  const wordTop = useWordTop({
    areaRef: wordAreaRef,
    isLow,
    wordScale,
    textScale,
    hasExample: useAtomValue(isShowExampleAtom),
    hasNotation: hasNotation && !isLow,
  })

  const [later] = useState(() => new AfterPaint())
  const attempts = useWordAttempts(later)
  const [rhythm] = useState(createRhythm)
  const openAttempt = (place: number) => attempts.open(words[place], { practiceId, language, dictation, isListening, isTyping, rhythm })
  // The word on show can be ahead of the state of the chapter, which follows once the word is painted.
  const attemptRef = useRef<WordAttempt>()
  attemptRef.current ??= openAttempt(index)
  const placeRef = useRef(index)
  const loopCountRef = useRef(0)
  const isTypingRef = useRef(isTyping)
  isTypingRef.current = isTyping
  /** From the touch that starts the practice until the page knows of it. A render in between still has the old state. */
  const isStartingRef = useRef(false)
  const [version, draw] = useReducer((old: number) => old + 1, 0)
  const [isPeeking, setIsPeeking] = useState(false)

  const [wrong, setWrong] = useState<{ at: number; letter: string } | null>(null)
  const [shakeCount, shake] = useReducer((old: number) => old + 1, 0)
  const wrongTimerRef = useRef(0)
  const clearWrong = () => {
    window.clearTimeout(wrongTimerRef.current)
    setWrong(null)
  }

  const keyboardRef = useRef<KeyboardRef>(null)
  const { areaRef, layout, width, noteTouch, learn } = usePhoneKeyboard(
    // The keys stay where they are for a whole chapter.
    language === 'ru' ? 'russian' : words.some((word) => isExamAnswer(word, language) && /\d/.test(word.name)) ? 'digits' : 'latin',
  )
  const { getLetterTip, noteLetter, noteMissedLetter } = useLetterTip(language)

  /** The first letter of the word when it came right after the end of the last one. */
  const doubtfulLetterRef = useRef<string>()

  const showWord = (place: number) => {
    placeRef.current = place
    attemptRef.current = openAttempt(place)
    noteMissedLetter(undefined)
    // A finger that stays down asked for the last word, not for this one.
    setIsPeeking(false)
    doubtfulLetterRef.current = undefined
    clearWrong()
    draw()
  }

  /** A finished word that was hidden stays with its meaning for a moment. This goes on from it. */
  const goOnRef = useRef<() => void>()
  const goOnTimerRef = useRef(0)
  /** The first letter of the next word, when a letter goes on to it. A user who listens has to hear that word first. */
  const firstOfNextRef = useRef<string>()
  const takeGoOn = () => {
    window.clearTimeout(goOnTimerRef.current)
    const goOn = goOnRef.current
    goOnRef.current = undefined
    return goOn
  }
  /** Everything that a key has begun. */
  const settle = useStableCallback(() => {
    later.flush()
    takeGoOn()?.()
  })

  // Another chapter, or a step that was not made by typing.
  useLayoutEffect(() => {
    const attempt = attemptRef.current
    // Its chapter is gone, and so is what comes after the word.
    if (attempt?.practiceId !== practiceId) takeGoOn()
    if (!later.isEmpty || !attempt || isFinished || !words[index]) return
    if (attempt.practiceId === practiceId && attempt.word === words[index]) return
    const isSameChapter = attempt.practiceId === practiceId && attempt.word === words[placeRef.current]
    answerEnding.clear()
    attempts.leave(attempt, isSameChapter ? placeRef.current : undefined)
    loopCountRef.current = 0
    showWord(index)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practiceId, words, index])

  // In the middle of a word, what is typed stays. The word was on show then, or it was looked up.
  const dictationRef = useRef(dictation)
  const wasListeningRef = useRef(isListening)
  useLayoutEffect(() => {
    const attempt = attemptRef.current
    const before = dictationRef.current
    const wasListening = wasListeningRef.current
    if ((before === dictation && wasListening === isListening) || !attempt) return
    dictationRef.current = dictation
    wasListeningRef.current = isListening
    const { typing } = attempt
    if (typing.times.length === 0 && typing.wrongCount === 0) attemptRef.current = openAttempt(placeRef.current)
    else {
      if (!before || !dictation) {
        typing.setShown(!dictation)
        attempt.dictation = undefined
      }
      attempt.isListening = false
      // Who begins to listen spells the word from its first letter.
      if (isListening && !typing.isDone) typing.restart()
    }
    clearWrong()
    draw()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dictation, isListening])

  // The time of a break is not typing time.
  const stoppedAtRef = useRef<number>()
  const endBreak = (now: number) => {
    if (stoppedAtRef.current !== undefined) attemptRef.current?.typing.addBreak(now - stoppedAtRef.current)
    stoppedAtRef.current = undefined
  }
  useLayoutEffect(() => {
    if (isTyping) return endBreak(performance.now())
    stoppedAtRef.current = performance.now()
    if (attemptRef.current) attemptRef.current.appearedAt = undefined
  }, [isTyping])

  // The keys are out of sight then.
  const isTooLow = useIsTooLow()
  useEffect(() => {
    if (!isTooLow) return
    later.flush()
    dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }, [isTooLow, later, dispatch])

  useEffect(() => {
    const onHide = () => {
      if (!document.hidden) return
      // Without a frame, nothing would come after it. The place is only saved once the page is drawn again.
      flushSync(() => {
        settle()
        dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
      })
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      settle()
      const attempt = attemptRef.current
      if (attempt) attempts.leave(attempt)
      window.clearTimeout(wrongTimerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settle, attempts, dispatch])

  const lastWordRef = useRef<WordAttempt>()
  const [answerEnding] = useState(() => new AnswerEnding<{ press: Press; now: number }>())
  useEffect(() => () => answerEnding.clear(), [answerEnding, isListening, isDictation])
  const typeHeld = useStableCallback((letter?: string) => {
    const typing = attemptRef.current?.typing
    const isWaiting = typing && !typing.isDone && typing.times.length === 0
    answerEnding.release((letters) => !!isWaiting && typing.canBeginWith(letters), letter).forEach(({ press, now }) => onPress(press, now))
  })
  /** The answer is right, and its writer goes on with the rest of a longer spelling. */
  const takeEnding = (press: Press, now: number, { typing }: WordAttempt) => {
    if (!answerEnding.isOpen || !press.letter || (typing.times.length > 0 && !typing.isDone)) return false
    if (answerEnding.take(press.letter, { press, now }, typing.isDone ? undefined : () => typeHeld())) return true
    typeHeld(press.letter)
    return false
  }
  const finishWord = (attempt: WordAttempt, isLate = false) => {
    answerEnding.begin(
      attempt.dictation && isExamAnswer(attempt.word, language) ? getKeyEndings(attempt.word, attempt.typing.text) : [],
      isLate,
    )
    lastWordRef.current = attempt
    noteWordEnd(attempt.word)
    const isLoop = loopCountRef.current < loopTimes - 1
    const place = placeRef.current
    const isLast = place >= words.length - 1
    loopCountRef.current = isLoop ? loopCountRef.current + 1 : 0
    const showNext = () => {
      if (isLoop) showWord(place)
      else if (!isLast) showWord(place + 1)
      else draw()
    }
    const save = () => {
      playRightSound()
      learn()
      attempts.finish(attempt)
    }
    const goOn = () =>
      dispatch({
        type: isLoop
          ? TypingStateActionType.LOOP_CURRENT_WORD
          : isLast
            ? TypingStateActionType.FINISH_CHAPTER
            : TypingStateActionType.NEXT_WORD,
      })

    // The results take the place of the last word, before anyone could see its accents.
    const hasLastNote = isLast && !isLoop && attempt.typing.noted.length > 0
    // A word that was only heard is seen before the next one is read, and so are the kana of one that was typed from memory.
    if (!isListening && !hasLastNote && !(isDictation && isWritingHidden(attempt.word, language, isListening))) {
      showNext()
      later.add(() => {
        save()
        goOn()
      })
      return
    }
    draw()
    later.add(() => {
      save()
      // It is not typing time.
      dispatch({ type: TypingStateActionType.SET_IS_WORD_ON_SHOW, payload: true, willRepeat: isLoop })
    })
    goOnRef.current = () => {
      goOn()
      showNext()
    }
    const next = isLoop ? attempt.word : words[place + 1]
    firstOfNextRef.current = isListening ? undefined : next?.name[0].toLowerCase()
    goOnTimerRef.current = window.setTimeout(settle, ANSWER_PAUSE)
  }

  // "27 Bridge St" is right too, but "Street" begins with it.
  const shortAnswerTimerRef = useRef<number>()
  useEffect(() => () => window.clearTimeout(shortAnswerTimerRef.current), [practiceId, index, isTyping])
  const finishShortAnswerLater = (attempt: WordAttempt) => {
    window.clearTimeout(shortAnswerTimerRef.current)
    const { typing, word } = attempt
    const text = attempt.dictation && isExamAnswer(word, language) ? findAnswer(word, typing.text.slice(0, typing.at)) : undefined
    if (!text) return
    shortAnswerTimerRef.current = window.setTimeout(() => {
      if (attemptRef.current !== attempt || typing.isDone) return
      typing.finishAs(text)
      finishWord(attempt, true)
    }, SHORT_ANSWER_BREAK)
  }

  const showMistake = (result: Extract<TypeResult, { kind: 'wrong' | 'back' }>, key: string | null) => {
    if (result.kind === 'back') {
      clearWrong()
      shake()
      return
    }
    if (key) keyboardRef.current?.showWrong(key)
    setWrong({ at: result.at, letter: result.letter })
    shake()
    window.clearTimeout(wrongTimerRef.current)
    wrongTimerRef.current = window.setTimeout(clearWrong, WRONG_TIME)
  }

  // The finger that starts to listen comes down before the word is heard.
  const isStartTouchRef = useRef(false)
  const onPress = (press: Press, now: number) => {
    if (isStartTouchRef.current) return
    const attempt = attemptRef.current
    if (!attempt) return
    if (
      press.letter &&
      goOnRef.current &&
      firstOfNextRef.current &&
      (press.letter === firstOfNextRef.current || !attempt.typing.isEndAgain(press.letter, now))
    ) {
      settle()
      onPress(press, now)
      return
    }
    if (takeEnding(press, now, attempt)) return
    const { typing } = attempt
    const { due } = typing
    const isExpected = press.letter !== null && typing.canTake(press.letter)
    if (chapterReview && placeRef.current === 0 && typing.times.length === 0 && !isExpected && isReviewJustStarted()) return
    // The s of `cats` for `cat` can also be the first letter of the next word, which is then typed from its beginning.
    const doubtfulLetter = doubtfulLetterRef.current
    doubtfulLetterRef.current = undefined
    if (press.letter && !isExpected && press.letter === doubtfulLetter) return
    if (isLetterCountHidden && press.letter && typing.times.length === 0 && typing.wrongCount === 0) {
      if (!isExpected && takeExtraLetter(attempt.word, now)) return
      if (canBeExtraLetter(attempt.word, now)) doubtfulLetterRef.current = press.letter
    }
    if (!press.isHardware) attempt.isTouched = true
    const result = typing.type(press.letter, now, press)
    if (result.kind === 'none') return
    window.clearTimeout(shortAnswerTimerRef.current)
    // The last word can still get a letter when this one is on show already. It is not the first one of this word.
    if (attempt.appearedAt !== undefined && result.kind !== 'ignored') {
      attempt.firstKeyTime = Math.max(0, Math.round(now - attempt.appearedAt))
      attempt.appearedAt = undefined
    }

    if ('isDone' in result) {
      if (press.start && due) noteTouch(due, press.start)
      if (wrong) clearWrong()
      const letter = typing.text[result.from]
      if (typing.isDone || typing.at > result.from) later.add(() => noteLetter(letter))
      if (result.isDone) finishWord(attempt)
      else {
        draw()
        finishShortAnswerLater(attempt)
      }
      return
    }
    draw()
    if (!('at' in result)) return
    showMistake(result, press.key)
    if (result.kind !== 'wrong') return
    const { at, letter } = result
    if (typing.isLetterShown(at)) noteMissedLetter(typing.text[at])
    later.add(() => {
      playWrongSound()
      if (canAutoPlay && (isListening || isAutoPlayAfterMistake)) soundRef.current?.playAgain()
      navigator.vibrate?.(24)
      attempts.noteMistake(attempt, at, letter)
    })
  }

  const hasKeySound = isKeySoundOpen && isOpenClickSound
  // Until then, the word on show is where the user has left the chapter.
  const hasBegunRef = useRef(false)
  const onTouch = useStableCallback((now: number) => {
    hasBegunRef.current = true
    if (!isTypingRef.current && !isStartingRef.current) {
      isStartTouchRef.current = isWaitingToHear
      isStartingRef.current = true
      // Before the time of this key is noted, not when the page knows that the practice goes on.
      endBreak(now)
      later.add(() => {
        isStartingRef.current = false
        dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
      })
    }
    later.add(() => {
      playKeySound()
      if (hasKeySound) navigator.vibrate?.(8)
    })
  })

  const onRelease = useStableCallback(() => {
    isStartTouchRef.current = false
    allowSound()
  })

  const step = useStableCallback((direction: 'prev' | 'next') => {
    // The finished word is on show while the user listens. The next one is the one that comes anyway.
    const isGoingOn = goOnRef.current !== undefined
    settle()
    hasBegunRef.current = true
    if (isGoingOn && direction === 'next') return
    loopCountRef.current = 0
    dispatch({ type: TypingStateActionType.STEP_WORD, direction })
  })
  const { markedWord, onMarkedKnown, undoMarked } = useMarkedWord(step)

  const [hasPeeked, setHasPeeked] = useAtom(hasPeekedOnPhoneAtom)
  const peekTimerRef = useRef(0)
  const onPeek = useStableCallback((isDown: boolean) => {
    window.clearTimeout(peekTimerRef.current)
    if (!isDown) {
      setIsPeeking(false)
      return
    }
    if (attemptRef.current?.typing.isShown) return
    peekTimerRef.current = window.setTimeout(() => {
      attemptRef.current?.typing.peek()
      setHasPeeked(true)
      setIsPeeking(true)
    }, PEEK_DELAY)
  })
  useEffect(() => () => window.clearTimeout(peekTimerRef.current), [])

  // The word that has been painted. Its sound, and the one of the next word, come after it.
  const settledWord = words[index]
  const nextWord = words[index + 1]
  usePreloadPronunciationSound(nextWord && getPronunciationText(nextWord, language), nextWord?.notation, isTyping, {
    dict: getOwnDict(nextWord),
  })

  const { word, typing } = attemptRef.current
  const written = getWrittenWord(word, language)
  const isNotationBeside = isLow && written !== word.name
  const notation =
    written === word.name ? undefined : fitNotation(written, isNotationBeside ? width * MAX_BESIDE : width, wordScale, isNotationBeside)
  const wordWidth = isNotationBeside && notation ? width - notation.width : width
  const [silentWord, setSilentWord] = useState<Word>()
  // The meaning stays, even when the sound comes after all.
  const onSoundFailedChange = useStableCallback((hasFailed: boolean) => {
    if (hasFailed) setSilentWord(settledWord)
  })
  const hasNoSound = isListening && silentWord === word
  useEffect(() => {
    if (hasNoSound && attemptRef.current) attemptRef.current.isListening = false
  }, [hasNoSound])
  const isExplained = typing.wrongCount >= MISTAKES_TO_MEANING || typing.isShown || typing.isDone || hasNoSound || isPeeking

  // Who begins to listen in the middle of the practice hears the word again.
  const wasReadyRef = useRef({ canAutoPlay, isListening })
  useEffect(() => {
    const before = wasReadyRef.current
    wasReadyRef.current = { canAutoPlay, isListening }
    if (isListening && !before.isListening && before.canAutoPlay && !soundRef.current?.isPlaying()) soundRef.current?.play()
  }, [canAutoPlay, isListening])
  useLateSound(settledWord, {
    isWaiting: isListening && canAutoPlay && !hasNoSound,
    isLoaded: () => soundRef.current?.isLoaded() ?? false,
    onLate: () => setSilentWord(settledWord),
  })
  useListeningRepeat(word, {
    isWaiting: isListening && canAutoPlay && word === settledWord && typing.times.length === 0 && typing.wrongCount === 0 && !typing.isDone,
    isPlaying: () => soundRef.current?.isPlaying() ?? false,
    playAgain: () => soundRef.current?.playAgain() ?? false,
  })
  // In a break, a user who does not know the word yet starts its sound with the next touch. That one is no letter of it.
  const [heardWord, setHeardWord] = useState<Word>()
  const onAskForSound = useStableCallback(() => setHeardWord(!isTyping && isListening ? settledWord : undefined))
  // Another break can be a long one.
  useEffect(() => {
    if (!isTyping) setHeardWord(undefined)
  }, [isTyping, isListening])
  const hasHeard = heardWord === word
  const isWaitingToHear =
    isListening && !isTyping && typing.times.length === 0 && !typing.isShown && !typing.isPeeked && !hasNoSound && !hasHeard
  const isRevealed = isDictation && typing.isShown
  const noted = lastWordRef.current?.typing.noted.length ? lastWordRef.current.typing.noted : undefined
  const dueHangul = typing.isLetterShown(typing.at) ? typing.dueHangul : null
  const letterTip = getLetterTip(typing.text, (at) => typing.isLetterShown(at), typing.isDone)
  const movedOn = useMovedOn()
  const skippedChapters = useSkippedChapters()
  const isFirstRecall = isDictation && !hasPeeked
  const toast = markedWord ? (
    <UndoToast text={t('knownWords.addedShort', { word: getPlainWord(markedWord, language) })} onUndo={undoMarked} />
  ) : movedOn && !isRevealed ? (
    <UndoToast text={movedOn.text} action={movedOn.back?.text} onUndo={movedOn.back?.goBack} />
  ) : skippedChapters ? (
    <UndoToast text={skippedChapters.text} action={t('autoReview.practiceAnyway')} onUndo={skippedChapters.goBack} />
  ) : chapterReview && index === 0 && !isRevealed ? (
    <UndoToast
      text={t(chapterReview.earlierCount > 0 ? 'autoReview.noteOnPhone' : 'autoReview.noteMissedOnPhone', { total: words.length })}
    />
  ) : !isTyping && index === 0 && hasReviewNote ? (
    <UndoToast
      text={t(isMissedPractice || reviewedListId !== DAILY_REVIEW_ID ? 'missedPractice.noteOnPhone' : 'dailyReview.noteOnPhone')}
    />
  ) : null
  const tip =
    isRevealed && !typing.isDone
      ? t('phone.typeRevealed')
      : hasNoSound
        ? t('listening.noSound')
        : isWaitingToHear
          ? t('listening.startOnPhone')
          : letterTip
            ? letterTip
            : !isTyping && !movedOn && (resumedIndex === index || (index > 0 && !hasBegunRef.current))
              ? t('phone.resumed', { number: index + 1 })
              : isFirstRecall && !toast
                ? t(isListening ? 'listening.tipOnPhone' : 'phone.recallTip')
                : null

  return (
    <div
      ref={areaRef}
      className="flex min-h-0 flex-1 touch-manipulation flex-col select-none [-webkit-touch-callout:none]"
      data-testid="phone-practice"
    >
      <PhoneHeader beforeChange={settle} />
      <div className="relative flex min-h-0 flex-1 flex-col text-center">
        {!isLow && <Neighbours onStep={step} notedWord={noted && lastWordRef.current?.word} noted={noted} />}
        <div ref={wordAreaRef} className="flex min-h-0 flex-1 flex-col">
          <div className="relative shrink-0" style={{ height: wordTop }}>
            {!isTyping && !isLow && <TodaysReview room={wordTop} />}
          </div>
          {/* On its side, a phone is wide enough for both in one line, and too low for two. */}
          <div className={isNotationBeside ? 'flex shrink-0 items-baseline justify-center' : 'contents'}>
            {notation && (
              <PhoneNotation
                written={written}
                language={language}
                fontSize={notation.fontSize}
                height={isNotationBeside ? 0 : NOTATION * wordScale}
                isHidden={isDictation && isWritingHidden(word, language, isListening) && !typing.isShown && !typing.isDone && !isPeeking}
              />
            )}
            <PhoneWord
              typing={typing}
              lang={typing.isHangul ? 'ko' : hasLatinAccents(language) || language === 'ru' || language === 'id' ? language : 'en'}
              version={version}
              stress={language === 'ru' ? word.notation : undefined}
              width={wordWidth}
              scale={wordScale}
              isOneLine={isNotationBeside}
              isPeeking={isPeeking}
              isLetterCountHidden={isLetterCountHidden}
              wrong={wrong}
              shakeCount={shakeCount}
              onPeek={onPeek}
            />
          </div>
          <div className="flex shrink-0 justify-center px-gutter low:-my-1.5 tight:-my-2.5">
            <PhoneSound
              ref={soundRef}
              word={settledWord}
              // Who has just asked for it does not get it twice.
              canAutoPlay={canAutoPlay && !(isListening && heardWord === settledWord)}
              onAsk={onAskForSound}
              isPaused={!isTyping}
              isPhoneticHidden={isListening && !isExplained}
              // On its side, a phone has no room for it.
              scale={isLow || isTight ? 1 : wordScale}
              onFailedChange={onSoundFailedChange}
            />
          </div>
          <WordDetails
            word={word}
            isDictation={isDictation}
            isListening={isListening}
            isTransVisible={isListening ? isExplained : isTransVisible}
            isAnswerHidden={isDictation && isSoundOpen && silentWord !== word && !typing.isShown && !typing.isDone && !isPeeking}
            scale={textScale}
          />
        </div>
        <ChapterNumbers
          actions={<WordButtons word={settledWord} isTyping={isTyping} onMarkedKnown={onMarkedKnown} beforeChange={settle} />}
          tip={tip}
          toast={toast}
        />
      </div>
      <Keyboard
        ref={keyboardRef}
        labels={typing.isHangul ? HANGUL_KEYS : undefined}
        nextKey={(typing.isHangul || typing.isRussian) && typing.isLetterShown(typing.at) ? typing.due : undefined}
        nextLabel={dueHangul?.letter ?? typing.dueRussian}
        twice={dueHangul?.isTwice ? (dueHangul.isAgain ? 'again' : 'first') : undefined}
        layout={layout}
        getWord={() => (attemptRef.current as WordAttempt).typing}
        onPress={onPress}
        onTouch={onTouch}
        onRelease={onRelease}
      />
    </div>
  )
}
