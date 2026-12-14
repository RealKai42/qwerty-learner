import type { DictationLetterState } from '@/utils/dictation'

export type MaskedLetterProps = {
  letter: string
  visible: boolean
  state?: DictationLetterState
}

const stateClassName: Record<DictationLetterState, string> = {
  normal: 'text-gray-600 dark:text-gray-50',
  correct: 'text-green-600 dark:text-green-400',
  wrong: 'text-red-600 dark:text-red-400',
}

/**
 * 默写用的字母：真实字母始终留在 DOM 里（保证拖选/复制得到原词），
 * 隐藏时只把字形设为透明，并用伪元素画 `_`（伪元素不参与选区）。
 */
export default function MaskedLetter({ letter, visible, state = 'normal' }: MaskedLetterProps) {
  return (
    <span
      data-masked={visible ? 'false' : 'true'}
      className={`relative inline-block font-mono ${stateClassName[state]}`}
      style={{ fontSize: 'inherit' }}
    >
      {visible ? (
        letter
      ) : (
        <>
          <span className="text-transparent">{letter}</span>
          <span
            aria-hidden
            data-mask="_"
            className="pointer-events-none absolute inset-0 flex select-none items-center justify-center after:content-[attr(data-mask)]"
          />
        </>
      )}
    </span>
  )
}
