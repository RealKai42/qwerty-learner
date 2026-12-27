import { EXPLICIT_SPACE } from '@/constants'
import { fontSizeConfigAtom } from '@/store'
import { useAtomValue } from 'jotai'
import React from 'react'

export type LetterState = 'normal' | 'correct' | 'wrong'

const stateClassNameMap: Record<string, Record<LetterState, string>> = {
  true: {
    normal: 'text-gray-400 dark:text-gray-400/80',
    correct: 'text-green-400 dark:text-green-700/80',
    wrong: 'text-red-400 dark:text-red-600/80',
  },
  false: {
    normal: 'text-gray-600 dark:text-gray-50/80',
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
