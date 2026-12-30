import type { PhoneTextWord, PhoneTyper } from './PhoneTyper'
import styles from './flow.module.css'
import { canMove } from '@/components/ui/motion'
import classNames from 'classnames'
import { memo, useLayoutEffect, useRef, useSyncExternalStore } from 'react'

type PhoneFlowWordProps = {
  typer: PhoneTyper
  word: PhoneTextWord
  /** The word that the sentence is for. */
  isTarget: boolean
  /** Whether the sentence is typed, also in an earlier visit. */
  isPast: boolean
}

/** Only the words that a key has changed are drawn again. */
function PhoneFlowWord({ typer, word, isTarget, isPast }: PhoneFlowWordProps) {
  useSyncExternalStore(typer.subscribe, () => word.version)
  const ref = useRef<HTMLSpanElement>(null)
  const { typing, characters, start, end, isCovered, shakeCount } = word

  const lastShakeRef = useRef(shakeCount)
  useLayoutEffect(() => {
    if (shakeCount === lastShakeRef.current) return
    lastShakeRef.current = shakeCount
    if (!canMove()) return
    ref.current?.animate?.(
      [0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 260 },
    )
  }, [shakeCount])

  const isCurrent = word === typer.dueWord
  const isTyped = isPast || typer.isPassed(word)
  const wrong = typer.wrong?.word === word ? typer.wrong : undefined
  const at = wrong?.at ?? typing.at
  // A sign before the first letter is not green before that letter is.
  const typedLength = isTyped ? characters.length : wrong || typing.times.length > 0 ? at : 0
  const shownLength = typer.getShownLength(word)

  return (
    <span
      ref={ref}
      data-word=""
      data-current={isCurrent || undefined}
      className={classNames(styles.word, { [styles.current]: isCurrent, [styles.target]: isTarget && isTyped })}
    >
      {characters.map((character, index) => {
        const isRight = index < typedLength
        const isWrong = index === wrong?.at
        const isBlank = isCovered && !isTyped && index >= start && index < end
        const isGiven = index - start < shownLength
        const half = isCurrent && !wrong && !isTyped && index === at && typing.isHalf ? typing.drawn : ''
        const isShown = isRight || isWrong || isGiven || half !== ''
        return (
          <span
            key={index}
            data-state={isRight ? 'right' : isWrong ? 'wrong' : half ? 'half' : isBlank ? (isShown ? 'hint' : 'blank') : undefined}
            className={classNames(styles.letter, {
              [styles.right]: isRight,
              [styles.wrong]: isWrong,
              [styles.half]: half !== '',
              [styles.blank]: isBlank,
              [styles.empty]: isBlank && !isShown,
              [styles.hint]: isBlank && isShown && !isRight && !isWrong && !half,
            })}
          >
            {isCurrent && index === at && <i className={styles.caret} />}
            {isWrong ? wrong?.letter : isBlank && half && !isGiven ? half : character}
          </span>
        )
      })}
    </span>
  )
}

export default memo(PhoneFlowWord)
