import type { TypingState, UserInputLog } from './type'
import type { WordPracticeStats } from '@/core/practice/level'
import { findRetryCopyIndexes } from '@/core/practice/retry'
import type { WordWithIndex } from '@/typings'
import type { LetterMistakes } from '@/utils/db/record'
import '@/utils/db/review-record'
import { mergeLetterMistake } from '@/utils/db/utils'
import shuffle from '@/utils/shuffle'
import { createContext } from 'react'

export const initialState: TypingState = {
  chapterData: {
    words: [],
    index: 0,
    wordCount: 0,
    correctCount: 0,
    wrongCount: 0,
    inputErrorCount: 0,
    wordRecordIds: [],
    userInputLogs: [],
    appendedWrongIndexes: [],
  },
  timerData: {
    time: 0,
    accuracy: 0,
    wpm: 0,
  },
  isTyping: false,
  isFinished: false,
  isShowSkip: false,
  isTransVisible: true,
  practicePass: 'typing',
  isLoopSingleWord: false,
  isSavingRecord: false,
}

export const initialUserInputLog: UserInputLog = {
  index: 0,
  correctCount: 0,
  wrongCount: 0,
  inputErrorCount: 0,
  LetterMistakes: {},
}

export enum TypingStateActionType {
  SETUP_CHAPTER = 'SETUP_CHAPTER',
  SET_IS_SKIP = 'SET_IS_SKIP',
  SET_IS_TYPING = 'SET_IS_TYPING',
  TOGGLE_IS_TYPING = 'TOGGLE_IS_TYPING',
  REPORT_WRONG_WORD = 'REPORT_WRONG_WORD',
  REPORT_INPUT_ERROR = 'REPORT_INPUT_ERROR',
  REPORT_CORRECT_WORD = 'REPORT_CORRECT_WORD',
  NEXT_WORD = 'NEXT_WORD',
  LOOP_CURRENT_WORD = 'LOOP_CURRENT_WORD',
  FINISH_CHAPTER = 'FINISH_CHAPTER',
  INCREASE_WRONG_WORD = 'INCREASE_WRONG_WORD',
  SKIP_WORD = 'SKIP_WORD',
  STEP_WORD = 'STEP_WORD',
  REPEAT_CHAPTER = 'REPEAT_CHAPTER',
  NEXT_CHAPTER = 'NEXT_CHAPTER',
  TOGGLE_WORD_VISIBLE = 'TOGGLE_WORD_VISIBLE',
  TOGGLE_TRANS_VISIBLE = 'TOGGLE_TRANS_VISIBLE',
  TICK_TIMER = 'TICK_TIMER',
  ADD_WORD_RECORD_ID = 'ADD_WORD_RECORD_ID',
  SET_IS_SAVING_RECORD = 'SET_IS_SAVING_RECORD',
  SET_IS_LOOP_SINGLE_WORD = 'SET_IS_LOOP_SINGLE_WORD',
  TOGGLE_IS_LOOP_SINGLE_WORD = 'TOGGLE_IS_LOOP_SINGLE_WORD',
  SET_REVISION_INDEX = 'SET_REVISION_INDEX',
  GO_TO_WORD = 'GO_TO_WORD',
  APPEND_PRACTICE_WORD = 'APPEND_PRACTICE_WORD',
  REMOVE_RETRY_COPY = 'REMOVE_RETRY_COPY',
  SET_CURRENT_ENTRY_STATS = 'SET_CURRENT_ENTRY_STATS',
}

export type TypingStateAction =
  | { type: TypingStateActionType.SETUP_CHAPTER; payload: { words: WordWithIndex[]; shouldShuffle: boolean; initialIndex?: number } }
  | { type: TypingStateActionType.SET_IS_SKIP; payload: boolean }
  | { type: TypingStateActionType.SET_IS_TYPING; payload: boolean }
  | { type: TypingStateActionType.TOGGLE_IS_TYPING }
  | { type: TypingStateActionType.REPORT_WRONG_WORD; payload: { letterMistake: LetterMistakes; appendWrongWords?: boolean } }
  | { type: TypingStateActionType.REPORT_CORRECT_WORD }
  | { type: TypingStateActionType.REPORT_INPUT_ERROR }
  | {
      type: TypingStateActionType.NEXT_WORD
      payload?: {
        updateReviewRecord?: (state: TypingState) => void
      }
    }
  | { type: TypingStateActionType.LOOP_CURRENT_WORD }
  | { type: TypingStateActionType.FINISH_CHAPTER }
  | { type: TypingStateActionType.SKIP_WORD }
  | { type: TypingStateActionType.STEP_WORD; direction: 'prev' | 'next' }
  | { type: TypingStateActionType.REPEAT_CHAPTER; shouldShuffle: boolean; pass?: 'typing' | 'dictation'; words?: WordWithIndex[] }
  | { type: TypingStateActionType.NEXT_CHAPTER }
  | { type: TypingStateActionType.TOGGLE_TRANS_VISIBLE }
  | { type: TypingStateActionType.TICK_TIMER; addTime?: number }
  | { type: TypingStateActionType.ADD_WORD_RECORD_ID; payload: number }
  | { type: TypingStateActionType.SET_IS_SAVING_RECORD; payload: boolean }
  | { type: TypingStateActionType.SET_IS_LOOP_SINGLE_WORD; payload: boolean }
  | { type: TypingStateActionType.TOGGLE_IS_LOOP_SINGLE_WORD }
  | { type: TypingStateActionType.GO_TO_WORD; payload: { index: number } }
  | { type: TypingStateActionType.APPEND_PRACTICE_WORD; payload: { word: string } }
  | { type: TypingStateActionType.REMOVE_RETRY_COPY; payload: { sourceIndex: number } }
  | {
      type: TypingStateActionType.SET_CURRENT_ENTRY_STATS
      payload: WordPracticeStats
    }

type Dispatch = (action: TypingStateAction) => void

/** 把某个源条目（Markdown 时是整个单元）复制一份追加到队尾，供错词加练重练 */
function appendRetryCopy(state: TypingState, sourceIndex: number) {
  const { words, userInputLogs, appendedWrongIndexes } = state.chapterData
  const source = words[sourceIndex]
  if (!source || appendedWrongIndexes.includes(sourceIndex)) return

  const appendCopy = (word: WordWithIndex, markdown?: WordWithIndex['markdown']) => {
    const index = words.length
    words.push({
      name: word.name,
      trans: [...word.trans],
      usphone: word.usphone,
      ukphone: word.ukphone,
      ...(word.notation ? { notation: word.notation } : {}),
      index,
      retry: true,
      retrySourceIndex: sourceIndex,
      ...(markdown ? { markdown } : {}),
    })
    userInputLogs.push({ ...structuredClone(initialUserInputLog), index })
  }

  if (source.markdown) {
    // Markdown：整单元重建，给一个新的 unitIndex，避免渲染缓存与 log 位置冲突
    const unitStart = sourceIndex - source.markdown.boldIndex
    const unitIndex = Math.max(0, ...words.map((word) => (word.markdown ? word.markdown.unitIndex + 1 : 0)))
    for (let k = 0; k < source.markdown.boldCount; k++) {
      const token = words[unitStart + k]
      if (!token?.markdown) continue
      appendCopy(token, { ...token.markdown, unitIndex, boldIndex: k })
      appendedWrongIndexes.push(unitStart + k)
    }
    return
  }

  appendCopy(source)
  appendedWrongIndexes.push(sourceIndex)
}

export const typingReducer = (state: TypingState, action: TypingStateAction) => {
  switch (action.type) {
    case TypingStateActionType.SETUP_CHAPTER: {
      const newState = structuredClone(initialState)
      const normalWords = action.payload.words.filter((word) => !word.retry)
      const retryWords = action.payload.words.filter((word) => word.retry)
      const words = action.payload.shouldShuffle ? [...shuffle(normalWords), ...retryWords] : action.payload.words
      let initialIndex = action.payload.initialIndex ?? 0
      if (initialIndex >= words.length) {
        initialIndex = 0
      }
      newState.chapterData.index = initialIndex
      newState.chapterData.words = words
      newState.chapterData.userInputLogs = words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      // Next Chapter starts practice before this list arrives. Keep that going,
      // so the first letter is typed instead of only dismissing the idle screen.
      newState.isTyping = state.isTyping

      return newState
    }
    case TypingStateActionType.SET_IS_SKIP:
      state.isShowSkip = action.payload
      break
    case TypingStateActionType.SET_IS_TYPING:
      state.isTyping = action.payload
      break

    case TypingStateActionType.TOGGLE_IS_TYPING:
      state.isTyping = !state.isTyping
      break
    case TypingStateActionType.REPORT_INPUT_ERROR: {
      const isRetryWord = state.chapterData.words[state.chapterData.index]?.retry === true
      if (!isRetryWord) state.chapterData.inputErrorCount += 1
      const wordLog = state.chapterData.userInputLogs[state.chapterData.index]
      wordLog.inputErrorCount += 1
      break
    }
    case TypingStateActionType.REPORT_CORRECT_WORD: {
      const isRetryWord = state.chapterData.words[state.chapterData.index]?.retry === true
      if (!isRetryWord) state.chapterData.correctCount += 1

      const wordLog = state.chapterData.userInputLogs[state.chapterData.index]
      wordLog.correctCount += 1
      break
    }
    case TypingStateActionType.REPORT_WRONG_WORD: {
      const isRetryWord = state.chapterData.words[state.chapterData.index]?.retry === true
      if (!isRetryWord) state.chapterData.wrongCount += 1

      const letterMistake = action.payload.letterMistake
      const wordLog = state.chapterData.userInputLogs[state.chapterData.index]
      wordLog.wrongCount += 1
      wordLog.LetterMistakes = mergeLetterMistake(wordLog.LetterMistakes, letterMistake)
      if (action.payload.appendWrongWords) appendRetryCopy(state, state.chapterData.index)
      break
    }
    case TypingStateActionType.SET_CURRENT_ENTRY_STATS: {
      const word = state.chapterData.words[state.chapterData.index]
      if (!word) break
      // 同一单元可能展开成多个练习词，开关和统计要同步到同一条目
      for (const candidate of state.chapterData.words) {
        if (candidate.entryId === word.entryId) candidate.entryStats = action.payload
      }
      break
    }
    case TypingStateActionType.REMOVE_RETRY_COPY: {
      const { sourceIndex } = action.payload
      for (const index of findRetryCopyIndexes(state.chapterData.words, sourceIndex)) {
        state.chapterData.words.splice(index, 1)
        state.chapterData.userInputLogs.splice(index, 1)
      }
      state.chapterData.appendedWrongIndexes = state.chapterData.appendedWrongIndexes.filter((index) => index !== sourceIndex)
      break
    }
    case TypingStateActionType.NEXT_WORD: {
      const finishedWord = state.chapterData.words[state.chapterData.index]
      state.chapterData.index += 1
      if (!finishedWord?.retry) state.chapterData.wordCount += 1
      state.isShowSkip = false

      if (action?.payload?.updateReviewRecord) {
        action.payload.updateReviewRecord(state)
      }
      break
    }
    case TypingStateActionType.LOOP_CURRENT_WORD:
      state.isShowSkip = false
      if (!state.chapterData.words[state.chapterData.index]?.retry) state.chapterData.wordCount += 1
      break
    case TypingStateActionType.FINISH_CHAPTER:
      if (!state.chapterData.words[state.chapterData.index]?.retry) state.chapterData.wordCount += 1
      state.isTyping = false
      state.isFinished = true
      state.isShowSkip = false
      break
    case TypingStateActionType.APPEND_PRACTICE_WORD: {
      const name = action.payload.word.trim()
      if (!name) break
      const index = state.chapterData.words.length
      state.chapterData.words.push({ name, trans: [], usphone: '', ukphone: '', index, retry: true })
      state.chapterData.userInputLogs.push({ ...structuredClone(initialUserInputLog), index })
      break
    }
    case TypingStateActionType.GO_TO_WORD: {
      const { index } = action.payload
      if (index >= 0 && index < state.chapterData.words.length) {
        state.chapterData.index = index
        state.isShowSkip = false
      }
      break
    }
    case TypingStateActionType.SKIP_WORD: {
      const newIndex = state.chapterData.index + 1
      if (newIndex >= state.chapterData.words.length) {
        state.isTyping = false
        state.isFinished = true
      } else {
        state.chapterData.index = newIndex
      }
      state.isShowSkip = false
      break
    }
    case TypingStateActionType.STEP_WORD: {
      // Move from the index at this dispatch. A rendered "next index" stays
      // put on the last word, and a second press before paint repeats it.
      const delta = action.direction === 'next' ? 1 : -1
      const newIndex = state.chapterData.index + delta
      if (action.direction === 'next' && newIndex >= state.chapterData.words.length) {
        state.isTyping = false
        state.isFinished = true
      } else if (newIndex >= 0 && newIndex < state.chapterData.words.length) {
        state.chapterData.index = newIndex
      }
      state.isShowSkip = false
      break
    }
    case TypingStateActionType.REPEAT_CHAPTER: {
      const newState = structuredClone(initialState)
      newState.chapterData.userInputLogs = state.chapterData.words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      newState.isTyping = true
      const repeatWords = action.words ?? state.chapterData.words
      newState.chapterData.words = action.shouldShuffle ? shuffle(repeatWords) : repeatWords
      newState.isTransVisible = state.isTransVisible
      newState.practicePass = action.pass ?? 'typing'
      return newState
    }
    case TypingStateActionType.NEXT_CHAPTER: {
      const newState = structuredClone(initialState)
      newState.chapterData.userInputLogs = state.chapterData.words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      newState.isTyping = true
      newState.isTransVisible = state.isTransVisible
      return newState
    }
    case TypingStateActionType.TOGGLE_TRANS_VISIBLE:
      state.isTransVisible = !state.isTransVisible
      break
    case TypingStateActionType.TICK_TIMER: {
      const increment = action.addTime === undefined ? 1 : action.addTime
      const newTime = state.timerData.time + increment
      const inputSum =
        state.chapterData.correctCount + state.chapterData.wrongCount + state.chapterData.inputErrorCount === 0
          ? 1
          : state.chapterData.correctCount + state.chapterData.wrongCount + state.chapterData.inputErrorCount

      state.timerData.time = newTime
      state.timerData.accuracy = Math.round((state.chapterData.correctCount / inputSum) * 100)
      state.timerData.wpm = Math.round((state.chapterData.wordCount / newTime) * 60)
      break
    }
    case TypingStateActionType.ADD_WORD_RECORD_ID: {
      state.chapterData.wordRecordIds.push(action.payload)
      break
    }
    case TypingStateActionType.SET_IS_SAVING_RECORD: {
      state.isSavingRecord = action.payload
      break
    }
    case TypingStateActionType.SET_IS_LOOP_SINGLE_WORD: {
      state.isLoopSingleWord = action.payload
      break
    }
    case TypingStateActionType.TOGGLE_IS_LOOP_SINGLE_WORD: {
      state.isLoopSingleWord = !state.isLoopSingleWord
      break
    }
    default: {
      return state
    }
  }
}

export const TypingContext = createContext<{ state: TypingState; dispatch: Dispatch } | null>(null)
