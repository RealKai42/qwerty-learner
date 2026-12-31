import { chooseRandomLetters, isLetterHidden } from '../hiddenLetters'
import { MISTAKES_TO_ANSWER } from '../listening'
import { takeShown } from '../shownWords'
import { TypingDispatchContext, TypingStateActionType } from '../store'
import type { AfterPaint } from './AfterPaint'
import { WordTyping } from './WordTyping'
import type { Rhythm } from './WordTyping'
import type { LanguageType, Word, WordDictationType } from '@/typings'
import { takeBackInterruptedWord, useCreateWordRecord, useSaveWordRecord } from '@/utils/db'
import { keepInterruptedWord } from '@/utils/db/interruptedWords'
import type { IWordRecord } from '@/utils/db/record'
import type { WordDraft } from '@/utils/db/wordDraft'
import { createWordDraft } from '@/utils/db/wordDraft'
import { isExamAnswer, matchAnswerKeys } from '@/utils/examAnswers'
import { matchRomajiInput } from '@/utils/kana'
import { getThinkingTime } from '@/utils/review/slowRecall'
import { useContext, useEffect, useMemo, useRef } from 'react'
import { flushSync } from 'react-dom'

/** One word on its way, with everything that its record needs. The user can be in another chapter when it is saved. */
export type WordAttempt = {
  word: Word
  practiceId: number
  typing: WordTyping
  /** What was hidden. Missing when the word was on show. */
  dictation: WordDictationType | undefined
  /** Whether it was asked for by its sound alone. */
  isListening: boolean
  /** Whether a key of the screen was used. A keyboard can be connected to a phone. */
  isTouched: boolean
  /** When the word came into view. Missing when practice was not running all the time since then. */
  appearedAt?: number
  firstKeyTime?: number
  createRecord: ReturnType<typeof useCreateWordRecord>
  draft?: WordDraft
  /** The right keys that the chapter knows about. */
  reportedCount: number
  isSaved: boolean
}

function hideLetters(text: string, dictation: WordDictationType): boolean[] {
  const chosen = chooseRandomLetters(text)
  return text.split('').map((letter, index) => isLetterHidden(dictation, letter, chosen[index]))
}

/** Saves the words of the phone the same way as the ones of the computer. `later` is the work that can still have a mistake in it. */
export function useWordAttempts(later: AfterPaint) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const createRecord = useCreateWordRecord()
  const saveRecord = useSaveWordRecord()
  const latestRef = useRef({ createRecord, saveRecord, dispatch })
  latestRef.current = { createRecord, saveRecord, dispatch }
  const currentRef = useRef<WordAttempt>()

  // Closing the page does not unmount anything. The mistakes are in the database by then, unless it is slow or full.
  useEffect(() => {
    let kept: { record: IWordRecord; draft: WordDraft } | undefined
    const onPageHide = () => {
      // With what comes of it: a finished word also moves the place in the chapter.
      flushSync(() => later.flush())
      const draft = currentRef.current?.draft
      const record = draft?.getUnsaved()
      if (!draft || !record) return
      kept = { record, draft }
      keepInterruptedWord(record)
    }
    const onPageShow = () => {
      if (kept) takeBackInterruptedWord(kept.record, kept.draft)
      kept = undefined
    }
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [later])

  return useMemo(() => {
    const toRecord = ({ word, typing, dictation, isListening, isTouched, firstKeyTime, createRecord }: WordAttempt, isPeeked = false) => {
      const record = createRecord({
        word: word.name,
        wrongCount: typing.wrongCount,
        letterTimeArray: typing.times.map((time) => Math.round(time)),
        letterMistake: structuredClone(typing.mistakes),
        isPeeked,
        dictation,
        isListening,
        firstKeyTime,
      })
      if (isTouched) record.isPhone = true
      return record
    }

    /** The right keys since the last time. `index` is the place of a word that is not the current one any more. */
    const reportRight = (attempt: WordAttempt, index?: number) => {
      const count = attempt.typing.rightCount - attempt.reportedCount
      if (count === 0) return
      attempt.reportedCount += count
      latestRef.current.dispatch({ type: TypingStateActionType.REPORT_CORRECT_WORD, count, index, isPhone: attempt.isTouched })
    }

    const save = (attempt: WordAttempt, isPeeked?: boolean) => {
      attempt.isSaved = true
      const record = toRecord(attempt, isPeeked)
      const time = getThinkingTime(record)
      if (attempt.typing.isDone && time !== undefined)
        latestRef.current.dispatch({ type: TypingStateActionType.REPORT_THINKING_TIME, time })
      latestRef.current.saveRecord(record, attempt.draft ?? createWordDraft(), attempt.practiceId)
    }

    return {
      open(
        word: Word,
        options: {
          practiceId: number
          language: LanguageType
          dictation: WordDictationType | undefined
          isListening: boolean
          isTyping: boolean
          rhythm: Rhythm
        },
      ): WordAttempt {
        const { practiceId, language, dictation, isListening, isTyping, rhythm } = options
        const isAnswer = isExamAnswer(word, language)
        currentRef.current = {
          word,
          practiceId,
          typing: new WordTyping(
            word.name,
            !dictation,
            rhythm,
            dictation && hideLetters(word.name, dictation),
            isListening ? MISTAKES_TO_ANSWER : undefined,
            language === 'romaji'
              ? (input) => matchRomajiInput(word.name, input, true, word.notation)
              : isAnswer && dictation
                ? (input) => matchAnswerKeys(word, input)
                : undefined,
            isAnswer,
            isAnswer && dictation ? (text) => hideLetters(text, dictation) : undefined,
          ),
          dictation,
          isListening,
          isTouched: false,
          appearedAt: isTyping ? performance.now() : undefined,
          createRecord: latestRef.current.createRecord,
          reportedCount: 0,
          isSaved: false,
        }
        return currentRef.current
      },
      /** Every mistake is saved at once. A browser can close the page without saving what it writes at that moment. */
      noteMistake(attempt: WordAttempt, at: number, letter: string) {
        attempt.draft ??= createWordDraft()
        attempt.draft.keep(toRecord(attempt))
        reportRight(attempt)
        latestRef.current.dispatch({
          type: TypingStateActionType.REPORT_WRONG_WORD,
          payload: { letterMistake: { [at]: [letter] }, wrongLetter: at },
          isPhone: attempt.isTouched,
        })
      },
      finish(attempt: WordAttempt) {
        const { dispatch } = latestRef.current
        const { typing, word, practiceId } = attempt
        dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: true })
        reportRight(attempt)
        const isPeeked = takeShown(word, practiceId) || typing.isPeeked
        if (isPeeked) dispatch({ type: TypingStateActionType.REPORT_PEEKED_WORD })
        save(attempt, isPeeked)
      },
      /** The user goes to another word before the end of this one. Its keys still count. Without `index`, its chapter is gone. */
      leave(attempt: WordAttempt, index?: number) {
        if (!attempt.isSaved && index !== undefined) reportRight(attempt, index)
        if (attempt.isSaved || attempt.typing.wrongCount === 0) return
        save(attempt)
      },
    }
  }, [])
}
