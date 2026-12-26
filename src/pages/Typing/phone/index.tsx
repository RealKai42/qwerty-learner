import ReviewNote from '../components/DailyReview/ReviewNote'
import KnownWord from '../components/WordPanel/components/Word/KnownWord'
import SaveWord from '../components/WordPanel/components/Word/SaveWord'
import { useMarkedWord } from '../hooks/useMarkedWord'
import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../store'
import { AfterPaint } from './AfterPaint'
import type { Press } from './Fingers'
import Keyboard from './Keyboard'
import type { KeyboardRef } from './Keyboard'
import PastWords from './PastWords'
import PhoneHeader from './PhoneHeader'
import PhoneSound from './PhoneSound'
import PhoneWord from './PhoneWord'
import TodaysReview from './TodaysReview'
import type { TypeResult } from './WordTyping'
import { createRhythm } from './WordTyping'
import { allowSound, useCanPlaySound } from './allowSound'
import { usePhoneKeyboard } from './usePhoneKeyboard'
import { useWordAttempts } from './useWordAttempt'
import type { WordAttempt } from './useWordAttempt'
import UndoToast from '@/components/UndoToast'
import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { defaultFontSizeConfig } from '@/constants'
import useKeySounds from '@/hooks/useKeySounds'
import { usePreloadPronunciationSound } from '@/hooks/usePronunciation'
import { useStableCallback } from '@/hooks/useStableCallback'
import {
  activeDictationConfigAtom,
  currentChapterAtom,
  currentDictInfoAtom,
  fontSizeConfigAtom,
  keySoundsConfigAtom,
  loopWordConfigAtom,
  pronunciationConfigAtom,
} from '@/store'
import { hasPeekedOnPhoneAtom } from '@/store/phoneAtom'
import { useAtom, useAtomValue } from 'jotai'
import { useContext, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** How long a wrong letter is on show, in milliseconds. */
const WRONG_TIME = 260
/** A finger that only brushes the word did not ask for the answer, in milliseconds. */
const PEEK_DELAY = 150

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
  const { practiceId, words, index, isTyping, isFinished } = useContext(CurrentWordContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const { language } = useAtomValue(currentDictInfoAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const { times: loopTimes } = useAtomValue(loopWordConfigAtom)
  const { isAutoPlayInDictation } = useAtomValue(pronunciationConfigAtom)
  const { isOpen: isKeySoundOpen, isOpenClickSound } = useAtomValue(keySoundsConfigAtom)
  const [playKeySound, playWrongSound, playRightSound] = useKeySounds()
  const { foreignFont, translateFont } = useAtomValue(fontSizeConfigAtom)
  const canPlaySound = useCanPlaySound()

  const [later] = useState(() => new AfterPaint())
  const attempts = useWordAttempts(later)
  const [rhythm] = useState(createRhythm)
  const openAttempt = (place: number) => attempts.open(words[place], { practiceId, isDictation, isTyping, rhythm })
  // The word on show can be ahead of the state of the chapter, which follows once the word is painted.
  const attemptRef = useRef<WordAttempt>()
  attemptRef.current ??= openAttempt(index)
  const placeRef = useRef(index)
  const loopCountRef = useRef(0)
  const isTypingRef = useRef(isTyping)
  isTypingRef.current = isTyping
  const [version, draw] = useReducer((old: number) => old + 1, 0)

  const [wrong, setWrong] = useState<{ at: number; letter: string } | null>(null)
  const [shakeCount, shake] = useReducer((old: number) => old + 1, 0)
  const wrongTimerRef = useRef(0)
  const clearWrong = () => {
    window.clearTimeout(wrongTimerRef.current)
    setWrong(null)
  }

  const keyboardRef = useRef<KeyboardRef>(null)
  const { layout, width, noteTouch, learn } = usePhoneKeyboard()

  const showWord = (place: number) => {
    placeRef.current = place
    attemptRef.current = openAttempt(place)
    clearWrong()
    draw()
  }

  // Another chapter, or a step that was not made by typing.
  useLayoutEffect(() => {
    const attempt = attemptRef.current
    if (!later.isEmpty || !attempt || isFinished || !words[index]) return
    if (attempt.practiceId === practiceId && attempt.word === words[index]) return
    attempts.leave(attempt)
    loopCountRef.current = 0
    showWord(index)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practiceId, words, index])

  // In the middle of a word, what is typed stays. The word was on show then, or it was looked up.
  const wasDictationRef = useRef(isDictation)
  useLayoutEffect(() => {
    const attempt = attemptRef.current
    if (wasDictationRef.current === isDictation || !attempt) return
    wasDictationRef.current = isDictation
    const { typing } = attempt
    if (typing.times.length === 0 && typing.wrongCount === 0) attemptRef.current = openAttempt(placeRef.current)
    else {
      typing.setShown(!isDictation)
      attempt.isDictation = false
    }
    clearWrong()
    draw()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDictation])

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

  useEffect(() => {
    const onHide = () => {
      // Without a frame, nothing would come after it.
      if (!document.hidden) return
      later.flush()
      dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      later.flush()
      const attempt = attemptRef.current
      if (attempt) attempts.leave(attempt)
      window.clearTimeout(wrongTimerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [later, attempts, dispatch])

  const finishWord = (attempt: WordAttempt) => {
    const isLoop = loopCountRef.current < loopTimes - 1
    const place = placeRef.current
    const isLast = place >= words.length - 1
    loopCountRef.current = isLoop ? loopCountRef.current + 1 : 0
    if (isLoop) showWord(place)
    else if (!isLast) showWord(place + 1)
    else draw()

    later.add(() => {
      playRightSound()
      learn()
      attempts.finish(attempt)
      dispatch({
        type: isLoop
          ? TypingStateActionType.LOOP_CURRENT_WORD
          : isLast
          ? TypingStateActionType.FINISH_CHAPTER
          : TypingStateActionType.NEXT_WORD,
      })
    })
  }

  const showMistake = (result: Extract<TypeResult, { kind: 'slip' | 'wrong' | 'back' }>, key: string | null) => {
    if (result.kind === 'back') {
      clearWrong()
      shake()
      return
    }
    if (key) keyboardRef.current?.showWrong(key)
    if (result.kind === 'slip') return
    setWrong({ at: result.at, letter: result.letter })
    shake()
    window.clearTimeout(wrongTimerRef.current)
    wrongTimerRef.current = window.setTimeout(clearWrong, WRONG_TIME)
  }

  const onPress = (press: Press, now: number) => {
    const attempt = attemptRef.current
    if (!attempt) return
    const { typing } = attempt
    const { due } = typing
    if (!press.isHardware) attempt.isTouched = true
    const result = typing.type(press.letter, now, press)
    if (result.kind === 'none') return
    // The last word can still get a letter when this one is on show already. It is not the first one of this word.
    if (attempt.appearedAt !== undefined && result.kind !== 'ignored') {
      attempt.firstKeyTime = Math.max(0, Math.round(now - attempt.appearedAt))
      attempt.appearedAt = undefined
    }

    if ('isDone' in result) {
      if (press.start && due && result.kind === 'right') noteTouch(due, press.start)
      if (wrong) clearWrong()
      if (result.isDone) finishWord(attempt)
      else draw()
      return
    }
    draw()
    if (!('at' in result)) return
    showMistake(result, press.key)
    if (result.kind !== 'wrong') return
    const { at, letter, isCounted } = result
    later.add(() => {
      playWrongSound()
      navigator.vibrate?.(24)
      if (isCounted) attempts.noteMistake(attempt, at, letter)
    })
  }

  const hasKeySound = isKeySoundOpen && isOpenClickSound
  // Until then, the word on show is where the user has left the chapter.
  const hasBegunRef = useRef(false)
  const onTouch = useStableCallback((now: number) => {
    hasBegunRef.current = true
    if (!isTypingRef.current) {
      isTypingRef.current = true
      // Before the time of this key is noted, not when the page knows that the practice goes on.
      endBreak(now)
      later.add(() => dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true }))
    }
    later.add(() => {
      playKeySound()
      if (hasKeySound) navigator.vibrate?.(8)
    })
  })

  const step = useStableCallback((direction: 'prev' | 'next') => {
    later.flush()
    hasBegunRef.current = true
    loopCountRef.current = 0
    dispatch({ type: TypingStateActionType.STEP_WORD, direction })
  })
  const { markedWord, onMarkedKnown, undoMarked } = useMarkedWord(step)

  const [isPeeking, setIsPeeking] = useState(false)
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
  usePreloadPronunciationSound(nextWord && getPronunciationText(nextWord, language), nextWord?.notation, isTyping)

  const { word, typing } = attemptRef.current
  const isRevealed = isDictation && typing.isShown
  const isFirstWord = index === 0 && currentChapter === 0
  const tip = isRevealed
    ? t('phone.typeRevealed')
    : isDictation && isTyping && !hasPeeked
    ? t('phone.recallTip')
    : isTyping
    ? ''
    : resumedIndex === index || (index > 0 && !hasBegunRef.current)
    ? t('phone.resumed', { number: index + 1 })
    : isDictation
    ? t('phone.recallTip')
    : isFirstWord
    ? t('phone.copyTip')
    : ''

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation select-none flex-col [-webkit-touch-callout:none]" data-testid="phone-practice">
      <PhoneHeader onStep={step} beforeChange={() => later.flush()} />
      {/* From the bottom up: the word stands right on the keys, where the eyes are. */}
      <div className="relative flex min-h-0 flex-1 flex-col justify-end overflow-hidden text-center">
        {!isTyping && <TodaysReview />}
        <PastWords />
        <div
          role="status"
          className="flex min-h-[1.5rem] shrink-0 items-center justify-center px-5 text-sm text-gray-500 dark:text-gray-400"
        >
          {markedWord ? (
            <UndoToast text={t('knownWords.added', { word: markedWord.name })} onUndo={undoMarked} />
          ) : (
            tip || (!isTyping && <ReviewNote />)
          )}
        </div>
        <Meaning key={word.name} trans={word.trans} scale={toScale(translateFont / defaultFontSizeConfig.translateFont)} />
        <PhoneWord
          typing={typing}
          version={version}
          width={width}
          scale={toScale(foreignFont / defaultFontSizeConfig.foreignFont)}
          isPeeking={isPeeking}
          wrong={wrong}
          shakeCount={shakeCount}
          onPeek={onPeek}
        />
        <div className="flex shrink-0 items-center justify-between px-1 [&_button]:h-11 [&_button]:min-w-[2.75rem]">
          <SaveWord word={settledWord} isTyping={isTyping} />
          <PhoneSound word={settledWord} canAutoPlay={isTyping && canPlaySound && (isAutoPlayInDictation || !isDictation)} />
          <KnownWord word={settledWord} isTyping={isTyping} onMarked={onMarkedKnown} />
        </div>
      </div>
      <Keyboard
        ref={keyboardRef}
        layout={layout}
        getWord={() => (attemptRef.current as WordAttempt).typing}
        onPress={onPress}
        onTouch={onTouch}
        onRelease={allowSound}
      />
    </div>
  )
}

function Meaning({ trans, scale }: { trans: string[]; scale: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)
  const update = () => {
    const box = ref.current
    if (box) setHasMore(box.scrollHeight - box.scrollTop - box.clientHeight > 4)
  }
  useLayoutEffect(update, [scale])

  return (
    <div
      ref={ref}
      onScroll={update}
      style={{ fontSize: 17 * scale }}
      className={`max-h-[max(6.5rem,24dvh)] shrink overflow-y-auto overscroll-contain px-6 pb-1.5 pt-2 leading-snug text-gray-900 [text-wrap:balance] dark:text-gray-100 ${
        hasMore ? '[mask-image:linear-gradient(#000_calc(100%-34px),transparent)]' : ''
      }`}
    >
      {trans.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  )
}
