import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import { wordDictationConfigAtom } from '@/store'
import { useAtomValue } from 'jotai'
import { useContext } from 'react'

/** 字牌左侧的下一词文本框；位置固定，不使用右上角的裸文字。 */
export default function NextWordBox() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const word = state.chapterData.words[state.chapterData.index + 1]

  if (!word) return null

  const text = wordDictationConfig.isOpen ? word.name.replace(/./g, '_') : word.name

  return (
    <button
      type="button"
      onClick={() => dispatch({ type: TypingStateActionType.STEP_WORD, direction: 'next' })}
      className="flex items-center gap-2 rounded-xl border border-gray-200/90 bg-white/80 px-3 py-1.5 font-mono text-base text-gray-700 shadow-sm transition-colors hover:border-indigo-200 hover:bg-indigo-50/60 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-300 dark:hover:border-indigo-700 dark:hover:bg-gray-700"
      title="下一个词"
    >
      <span>{text}</span>
      <span className="text-gray-400">→</span>
    </button>
  )
}
