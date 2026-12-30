import type { LetterState } from './Letter'
import type { LetterMistakes } from '@/utils/db/record'
import type { OpenKeys } from '@/utils/letterKeys'
import { NO_OPEN_KEYS } from '@/utils/letterKeys'

export type WordState = {
  displayWord: string
  inputWord: string
  letterStates: LetterState[]
  isFinished: boolean
  // 是否出现输入错误
  hasWrong: boolean
  // 记录是否已经出现过输入错误
  hasMadeInputWrong: boolean
  // 用户输入错误的次数
  wrongCount: number
  startTime: string
  endTime: string
  inputCount: number
  correctCount: number
  letterTimeArray: number[]
  letterMistake: LetterMistakes
  // 用于随机隐藏字母功能
  randomLetterVisible: boolean[]
  /** What the keys so far leave open, in a language whose letters take more than one key. */
  openKeys: OpenKeys
  /** After a mistake in a Korean syllable that stays: how many of its keys are still on their way. They are part of that mistake. */
  keysToPass: number
  /** The letters that were typed without their accent, as their indexes. */
  plainLetters: number[]
}

export const initialWordState: WordState = {
  displayWord: '',
  inputWord: '',
  letterStates: [],
  isFinished: false,
  hasWrong: false,
  hasMadeInputWrong: false,
  wrongCount: 0,
  startTime: '',
  endTime: '',
  inputCount: 0,
  correctCount: 0,
  letterTimeArray: [],
  letterMistake: {},
  randomLetterVisible: [],
  openKeys: NO_OPEN_KEYS,
  keysToPass: 0,
  plainLetters: [],
}
