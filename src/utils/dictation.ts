import type { WordDictationType } from '@/typings'

export type DictationLetterState = 'normal' | 'correct' | 'wrong'

export type DictationConfig = {
  isOpen: boolean
  type: WordDictationType
}

export const DICTATION_VOWELS = ['A', 'E', 'I', 'O', 'U']

/** 当前/已输入词的字母是否可见：正确字母始终显示；hideAll/hideVowel/hideConsonant/randomHide 按配置 */
export function isDictationLetterVisible(
  index: number,
  letterStates: DictationLetterState[],
  displayWord: string,
  randomLetterVisible: boolean[],
  config: DictationConfig,
  revealAll = false,
): boolean {
  if (revealAll) return true
  if (letterStates[index] === 'correct') return true
  if (!config.isOpen) return true
  if (config.type === 'hideAll') return false

  const letter = displayWord[index] ?? ''
  const isVowel = DICTATION_VOWELS.includes(letter.toUpperCase())

  if (config.type === 'hideVowel') return !isVowel
  if (config.type === 'hideConsonant') return isVowel
  if (config.type === 'randomHide') return Boolean(randomLetterVisible[index])
  return true
}

/** 尚未练到的 token：hideAll / randomHide 全遮；元音/辅音按字母处理 */
export function isFutureDictationLetterVisible(letter: string, config: DictationConfig): boolean {
  if (!config.isOpen) return true
  if (config.type === 'hideAll' || config.type === 'randomHide') return false

  const isVowel = DICTATION_VOWELS.includes(letter.toUpperCase())
  if (config.type === 'hideVowel') return !isVowel
  if (config.type === 'hideConsonant') return isVowel
  return true
}
