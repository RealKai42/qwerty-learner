import type { ChapterData, ChapterStats, TypingState, UserInputLog } from './type'
import type { WordWithIndex } from '@/typings'
import type { LetterMistakes } from '@/utils/db/record'
import '@/utils/db/review-record'
import { mergeLetterMistake } from '@/utils/db/utils'
import shuffle from '@/utils/shuffle'
import { produce } from 'immer'
import { createContext } from 'react'

export const initialState: TypingState = {
  practiceId: 0,
  chapterData: {
    words: [],
    index: 0,
    wordCount: 0,
    correctCount: 0,
    wrongCount: 0,
    wordRecordIds: [],
    userInputLogs: [],
  },
  timerData: {
    time: 0,
    wpm: 0,
  },
  isTyping: false,
  isFinished: false,
  isShowSkip: false,
  isLoopSingleWord: false,
  isSavingRecord: false,
  isWordOnShow: false,
  willRepeatWord: false,
  isMissingStats: false,
  isPhone: false,
}

let lastPracticeId = 0
/** React can run the reducer again for the same action, and the chapter must keep its number then. */
const practiceIds = new WeakMap<TypingStateAction, number>()

function createState(action: TypingStateAction): TypingState {
  const practiceId = practiceIds.get(action) ?? ++lastPracticeId
  practiceIds.set(action, practiceId)
  return { ...structuredClone(initialState), practiceId }
}

export const initialUserInputLog: UserInputLog = {
  index: 0,
  correctCount: 0,
  wrongCount: 0,
  LetterMistakes: {},
}

/** The end of the words. After the ones from earlier, it leads back to the results of the chapter. */
function finish(state: TypingState) {
  state.isTyping = false
  state.isFinished = true
  state.isShowSkip = false
  const { reviewedChapter, isSavingRecord, chapterData } = state
  if (!reviewedChapter) return
  const { words, userInputLogs } = chapterData
  Object.assign(state, reviewedChapter, {
    isSavingRecord,
    isWordOnShow: false,
    review: { words, userInputLogs },
    reviewedChapter: undefined,
  })
}

export enum TypingStateActionType {
  SETUP_CHAPTER = 'SETUP_CHAPTER',
  SET_IS_SKIP = 'SET_IS_SKIP',
  SET_IS_TYPING = 'SET_IS_TYPING',
  TOGGLE_IS_TYPING = 'TOGGLE_IS_TYPING',
  REPORT_WRONG_WORD = 'REPORT_WRONG_WORD',
  REPORT_CORRECT_WORD = 'REPORT_CORRECT_WORD',
  REPORT_PEEKED_WORD = 'REPORT_PEEKED_WORD',
  REPORT_THINKING_TIME = 'REPORT_THINKING_TIME',
  NEXT_WORD = 'NEXT_WORD',
  LOOP_CURRENT_WORD = 'LOOP_CURRENT_WORD',
  FINISH_CHAPTER = 'FINISH_CHAPTER',
  INCREASE_WRONG_WORD = 'INCREASE_WRONG_WORD',
  SKIP_WORD = 'SKIP_WORD',
  STEP_WORD = 'STEP_WORD',
  REPEAT_CHAPTER = 'REPEAT_CHAPTER',
  START_REVIEW = 'START_REVIEW',
  END_REVIEW = 'END_REVIEW',
  RESTORE_CHAPTER = 'RESTORE_CHAPTER',
  NEXT_CHAPTER = 'NEXT_CHAPTER',
  TOGGLE_WORD_VISIBLE = 'TOGGLE_WORD_VISIBLE',
  TICK_TIMER = 'TICK_TIMER',
  ADD_WORD_RECORD_ID = 'ADD_WORD_RECORD_ID',
  SET_IS_SAVING_RECORD = 'SET_IS_SAVING_RECORD',
  SET_IS_WORD_ON_SHOW = 'SET_IS_WORD_ON_SHOW',
  SET_IS_LOOP_SINGLE_WORD = 'SET_IS_LOOP_SINGLE_WORD',
  TOGGLE_IS_LOOP_SINGLE_WORD = 'TOGGLE_IS_LOOP_SINGLE_WORD',
  SET_REVISION_INDEX = 'SET_REVISION_INDEX',
}

export type TypingStateAction =
  | {
      type: TypingStateActionType.SETUP_CHAPTER
      payload: { words: WordWithIndex[]; shouldShuffle: boolean; initialIndex?: number; stats?: ChapterStats }
    }
  | { type: TypingStateActionType.SET_IS_SKIP; payload: boolean }
  | { type: TypingStateActionType.SET_IS_TYPING; payload: boolean; key?: string }
  | { type: TypingStateActionType.TOGGLE_IS_TYPING }
  | { type: TypingStateActionType.REPORT_WRONG_WORD; payload: { letterMistake: LetterMistakes; wrongLetter?: number }; isPhone?: boolean }
  /** The phone reports the letters of a word at once, with their `count`. */
  | { type: TypingStateActionType.REPORT_CORRECT_WORD; count?: number; index?: number; isPhone?: boolean }
  | { type: TypingStateActionType.REPORT_PEEKED_WORD }
  | { type: TypingStateActionType.REPORT_THINKING_TIME; time: number }
  | { type: TypingStateActionType.NEXT_WORD }
  | { type: TypingStateActionType.LOOP_CURRENT_WORD }
  | { type: TypingStateActionType.FINISH_CHAPTER }
  | { type: TypingStateActionType.SKIP_WORD }
  | { type: TypingStateActionType.STEP_WORD; direction: 'prev' | 'next' }
  | { type: TypingStateActionType.REPEAT_CHAPTER; shouldShuffle: boolean; words: WordWithIndex[] }
  /** After a finished chapter, words from earlier. */
  | { type: TypingStateActionType.START_REVIEW; words: WordWithIndex[] }
  /** The user wants no more of them. */
  | { type: TypingStateActionType.END_REVIEW }
  | { type: TypingStateActionType.RESTORE_CHAPTER; state: TypingState }
  | { type: TypingStateActionType.NEXT_CHAPTER }
  | { type: TypingStateActionType.TICK_TIMER; addTime?: number }
  | { type: TypingStateActionType.ADD_WORD_RECORD_ID; payload: { id: number; practiceId: number } }
  | { type: TypingStateActionType.SET_IS_SAVING_RECORD; payload: boolean }
  | { type: TypingStateActionType.SET_IS_WORD_ON_SHOW; payload: boolean; willRepeat?: boolean }
  | { type: TypingStateActionType.SET_IS_LOOP_SINGLE_WORD; payload: boolean }
  | { type: TypingStateActionType.TOGGLE_IS_LOOP_SINGLE_WORD }

export type TypingDispatch = (action: TypingStateAction) => void

/** Once the word is typed to its end. Not known for the words from before a refresh in an older version. */
function markFinished({ chapterData }: TypingState) {
  const wordLog = chapterData.userInputLogs[chapterData.index]
  if (wordLog) wordLog.isFinished = true
}

/** Not in the state: it has to fit the counts beside it at any time, and they change with every key. */
export function getAccuracy({ correctCount, wrongCount }: Pick<ChapterData, 'correctCount' | 'wrongCount'>) {
  const typedCount = correctCount + wrongCount
  // No keystrokes is not a miss. Dividing 0 by a stand-in 1 showed 0%.
  return typedCount === 0 ? 100 : Math.round((correctCount / typedCount) * 100)
}

function updateSpeed(state: TypingState) {
  const { time } = state.timerData
  // The chapter can end before the first second. Dividing by zero is NaN.
  state.timerData.wpm = time === 0 ? 0 : Math.round((state.chapterData.wordCount / time) * 60)
}

export const typingReducer = (state: TypingState, action: TypingStateAction) => {
  switch (action.type) {
    case TypingStateActionType.SETUP_CHAPTER: {
      const newState = createState(action)
      const words = action.payload.shouldShuffle ? shuffle(action.payload.words) : action.payload.words
      let initialIndex = action.payload.initialIndex ?? 0
      if (initialIndex >= words.length) {
        initialIndex = 0
      }
      newState.chapterData.index = initialIndex
      newState.isMissingStats = initialIndex > 0 && !action.payload.stats
      newState.chapterData.words = words
      newState.chapterData.userInputLogs = words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      if (action.payload.stats) {
        const { time, isPhone = false, ...counts } = action.payload.stats
        Object.assign(newState.chapterData, counts)
        newState.timerData.time = time
        newState.isPhone = isPhone
        updateSpeed(newState)
      }
      // Next Chapter starts practice before this list arrives. Keep that going,
      // so the first letter is typed instead of only dismissing the idle screen.
      newState.isTyping = state.isTyping
      if (words.length === 0) newState.isGoingOn = state.isGoingOn

      return newState
    }
    case TypingStateActionType.SET_IS_SKIP:
      state.isShowSkip = action.payload
      break
    case TypingStateActionType.SET_IS_TYPING:
      state.isTyping = action.payload
      state.startKey = action.key
      break

    case TypingStateActionType.TOGGLE_IS_TYPING:
      state.isTyping = !state.isTyping
      state.startKey = undefined
      break
    case TypingStateActionType.REPORT_CORRECT_WORD: {
      const { count = 1, index = state.chapterData.index, isPhone } = action
      if (isPhone) state.isPhone = true
      state.chapterData.correctCount += count

      const wordLog = state.chapterData.userInputLogs[index]
      wordLog.correctCount += count
      break
    }
    case TypingStateActionType.REPORT_PEEKED_WORD: {
      state.chapterData.userInputLogs[state.chapterData.index].isPeeked = true
      break
    }
    case TypingStateActionType.REPORT_THINKING_TIME: {
      const wordLog = state.chapterData.userInputLogs[state.chapterData.index]
      wordLog.thinkingTime = Math.max(wordLog.thinkingTime ?? 0, action.time)
      break
    }
    case TypingStateActionType.REPORT_WRONG_WORD: {
      if (action.isPhone) state.isPhone = true
      state.chapterData.wrongCount += 1

      const letterMistake = action.payload.letterMistake
      const wordLog = state.chapterData.userInputLogs[state.chapterData.index]
      wordLog.wrongCount += 1
      wordLog.LetterMistakes = mergeLetterMistake(wordLog.LetterMistakes, letterMistake)
      const { wrongLetter } = action.payload
      if (wrongLetter !== undefined && !wordLog.wrongLetters?.includes(wrongLetter)) {
        wordLog.wrongLetters = [...(wordLog.wrongLetters ?? []), wrongLetter]
      }
      break
    }
    case TypingStateActionType.NEXT_WORD: {
      markFinished(state)
      state.isWordOnShow = false
      state.chapterData.index += 1
      state.chapterData.wordCount += 1
      state.isShowSkip = false
      break
    }
    case TypingStateActionType.LOOP_CURRENT_WORD:
      markFinished(state)
      state.isWordOnShow = false
      state.isShowSkip = false
      state.chapterData.wordCount += 1
      break
    case TypingStateActionType.FINISH_CHAPTER:
      markFinished(state)
      state.isWordOnShow = false
      state.chapterData.wordCount += 1
      finish(state)
      break
    case TypingStateActionType.SKIP_WORD: {
      state.isWordOnShow = false
      const newIndex = state.chapterData.index + 1
      if (newIndex >= state.chapterData.words.length) {
        finish(state)
        break
      }
      state.chapterData.index = newIndex
      state.isShowSkip = false
      break
    }
    case TypingStateActionType.STEP_WORD: {
      // Move from the index at this dispatch. A rendered "next index" stays
      // put on the last word, and a second press before paint repeats it.
      state.isWordOnShow = false
      const delta = action.direction === 'next' ? 1 : -1
      const newIndex = state.chapterData.index + delta
      if (action.direction === 'next' && newIndex >= state.chapterData.words.length) {
        finish(state)
        break
      }
      if (newIndex >= 0 && newIndex < state.chapterData.words.length) {
        state.chapterData.index = newIndex
      }
      state.isShowSkip = false
      break
    }
    case TypingStateActionType.REPEAT_CHAPTER: {
      const newState = createState(action)
      newState.chapterData.userInputLogs = action.words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      newState.isTyping = true
      newState.chapterData.words = action.shouldShuffle ? shuffle(action.words) : action.words
      // The words from earlier start over, and the chapter before them stays done.
      newState.reviewedChapter = state.reviewedChapter
      return newState
    }
    case TypingStateActionType.START_REVIEW: {
      const newState = createState(action)
      newState.chapterData.words = action.words
      newState.chapterData.userInputLogs = action.words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      newState.isTyping = true
      newState.isSavingRecord = state.isSavingRecord
      newState.reviewedChapter = state
      return newState
    }
    case TypingStateActionType.END_REVIEW:
      if (state.reviewedChapter) finish(state)
      break
    case TypingStateActionType.RESTORE_CHAPTER:
      return { ...action.state, isTyping: false }
    case TypingStateActionType.NEXT_CHAPTER: {
      const newState = createState(action)
      newState.chapterData.userInputLogs = state.chapterData.words.map((_, index) => ({ ...structuredClone(initialUserInputLog), index }))
      newState.isTyping = true
      newState.isGoingOn = true
      return newState
    }
    case TypingStateActionType.TICK_TIMER: {
      // Showing a finished word is not typing time. Counting it would lower the speed.
      if (state.isWordOnShow) break
      state.timerData.time += action.addTime ?? 1
      updateSpeed(state)
      break
    }
    case TypingStateActionType.ADD_WORD_RECORD_ID: {
      // The user can be in another chapter before the database confirms the word.
      if (action.payload.practiceId === state.practiceId) state.chapterData.wordRecordIds.push(action.payload.id)
      else if (action.payload.practiceId === state.reviewedChapter?.practiceId)
        state.reviewedChapter.chapterData.wordRecordIds.push(action.payload.id)
      break
    }
    case TypingStateActionType.SET_IS_SAVING_RECORD: {
      state.isSavingRecord = action.payload
      break
    }
    case TypingStateActionType.SET_IS_WORD_ON_SHOW: {
      state.isWordOnShow = action.payload
      state.willRepeatWord = action.willRepeat ?? false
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

/**
 * What is saved of the practice. A finished word that is still on show is done: who leaves then goes on with the next one,
 * or has finished the chapter.
 */
export function getStateToSave(state: TypingState): TypingState {
  const { index, words } = state.chapterData
  if (!state.isWordOnShow || state.willRepeatWord || !words[index]) return state
  const type = index < words.length - 1 ? TypingStateActionType.NEXT_WORD : TypingStateActionType.FINISH_CHAPTER
  return produce(state, (draft) => {
    typingReducer(draft, { type })
  })
}

/** Everything about the practice. It changes with every key and every second, so only what shows the numbers reads it. */
export const TypingContext = createContext<{ state: TypingState; dispatch: TypingDispatch } | null>(null)

/** Never changes, so that a button which only dispatches does not render with every key. */
export const TypingDispatchContext = createContext<TypingDispatch | null>(null)

/** What changes when the practice starts, stops or gets other words. */
export type PracticeStatus = Pick<TypingState, 'isTyping' | 'isFinished'> & {
  isTransVisible: boolean
  words: WordWithIndex[]
  /** The chapter is over, and its last word is not in the database yet. */
  isSavingLastWord: boolean
}

export const PracticeStatusContext = createContext<PracticeStatus | null>(null)

/** What the word on show depends on. It changes with the word, not with its letters. */
export type CurrentWordState = Pick<TypingState, 'isTyping' | 'startKey' | 'isFinished' | 'isShowSkip'> & {
  isTransVisible: boolean
  practiceId: number
  words: WordWithIndex[]
  index: number
  /** There is something to continue. */
  hasStarted: boolean
}

export const CurrentWordContext = createContext<CurrentWordState | null>(null)
