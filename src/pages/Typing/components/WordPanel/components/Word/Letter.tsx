import { EXPLICIT_SPACE } from '@/constants'
import { fontSizeConfigAtom } from '@/store'
import { useAtomValue } from 'jotai'
import React from 'react'

/** `half`: the first of its two keys is typed. `noted`: typed without its accent, from memory. */
export type LetterState = 'normal' | 'half' | 'correct' | 'noted' | 'wrong'

const stateClassNameMap: Record<string, Record<LetterState, string>> = {
  true: {
    normal: 'text-gray-400 dark:text-gray-400/80',
    half: 'text-gray-400 dark:text-gray-400/80',
    noted: 'text-green-400 dark:text-green-700/80',
    correct: 'text-green-400 dark:text-green-700/80',
    wrong: 'text-red-400 dark:text-red-600/80',
  },
  false: {
    normal: 'text-gray-600 dark:text-gray-50/80',
    half: 'text-green-600/50 dark:text-green-400/40',
    noted: 'text-warning underline decoration-2 underline-offset-8',
    correct: 'text-green-600 dark:text-green-400/80',
    wrong: 'text-red-600 dark:text-red-400/80',
  },
}

export type LetterProps = {
  letter: string
  state?: LetterState
  visible?: boolean
  isSmall?: boolean
}

const Letter: React.FC<LetterProps> = ({ letter, state = 'normal', visible = true, isSmall = false }) => {
  const { foreignFont } = useAtomValue(fontSizeConfigAtom)
  return (
    <span
      className={`m-0 p-0 font-mono font-normal ${
        stateClassNameMap[(letter === EXPLICIT_SPACE) as unknown as string][state]
      } pr-[0.2rem] duration-0`}
      style={{ fontSize: `${isSmall ? Math.min(foreignFont, 32) : foreignFont}px` }}
    >
      {visible ? letter : '_'}
    </span>
  )
}

export default React.memo(Letter)
