import type { SentenceTyper, TyperWord } from '../SentenceTyper'
import styles from './Flow.module.css'
import { drawTyped } from '@/utils/letterKeys'
import classNames from 'classnames'
import { memo, useSyncExternalStore } from 'react'

type TyperWordViewProps = {
  typer: SentenceTyper
  word: TyperWord
  /** The word that the sentence is for. */
  isTarget: boolean
}

/** Only the words that a key has changed are drawn again. */
function TyperWordView({ typer, word, isTarget }: TyperWordViewProps) {
  useSyncExternalStore(typer.subscribe, () => word.version)

  const isCurrent = word === typer.word && !typer.isDone
  const isHidden = typer.isHidden(word)
  const shownLength = typer.getShownLength(word)

  return (
    <span
      data-word=""
      className={classNames(styles.word, {
        [styles.current]: isCurrent,
        [styles.finished]: word.isFinished,
        [styles.broken]: word.isFinished && word.marks.some((mark) => mark !== 'right'),
        [styles.shake]: isCurrent && typer.isClearing(word),
        [styles.bumpA]: isCurrent && word.bumpCount % 2 === 1,
        [styles.bumpB]: isCurrent && word.bumpCount > 0 && word.bumpCount % 2 === 0,
      })}
    >
      {word.characters.map((character, index) => {
        const mark = word.marks[index]
        const isPunctuation = index < word.start || index >= word.end
        const isBlank = isHidden && !isPunctuation
        const half = index === word.position ? drawTyped(word.open.typed) : ''
        const isGiven = index - word.start < shownLength
        const isShown = mark !== undefined || isGiven || half !== ''
        // The wrong letter tells more than the right one, as long as the word can be corrected.
        const typed = typeof mark === 'object' && !word.isFinished ? mark.typed : isBlank && half && !isGiven ? half : character
        return (
          <span
            key={index}
            data-state={mark === 'right' ? 'right' : mark ? 'wrong' : half ? 'half' : isBlank ? (isShown ? 'hint' : 'blank') : undefined}
            className={classNames(styles.character, {
              [styles.right]: mark === 'right',
              [styles.half]: half !== '',
              [styles.wrong]: mark !== undefined && mark !== 'right',
              [styles.target]: isTarget && !isPunctuation && (mark === undefined || mark === 'right'),
              [styles.blank]: isBlank,
              [styles.empty]: isBlank && !isShown,
              [styles.hint]: isBlank && isShown && mark === undefined && !half,
            })}
          >
            {typed}
          </span>
        )
      })}
    </span>
  )
}

export default memo(TyperWordView)
