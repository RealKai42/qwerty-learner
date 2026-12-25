import type { SentenceTyper } from '../SentenceTyper'
import Caret from './Caret'
import styles from './Flow.module.css'
import TyperWordView from './TyperWordView'
import { useRef } from 'react'

type TypedSentenceProps = {
  typer: SentenceTyper
  words: SentenceTyper['words']
  /** The word that the sentence is for, in lower case. */
  target?: string
  isCurrent: boolean
  isPaused: boolean
}

/** The English words of a sentence, with the caret where the user types. */
export default function TypedSentence({ typer, words, target, isCurrent, isPaused }: TypedSentenceProps) {
  const sentenceRef = useRef<HTMLParagraphElement>(null)
  return (
    <p ref={sentenceRef} lang="en" translate="no" className={styles.sentence}>
      {words.map((word, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <TyperWordView
            typer={typer}
            word={word}
            isTarget={target !== undefined && word.characters.slice(word.start, word.end).join('').toLowerCase() === target}
          />
        </span>
      ))}
      {isCurrent && <Caret typer={typer} sentenceRef={sentenceRef} firstWord={typer.words.indexOf(words[0])} isPaused={isPaused} />}
    </p>
  )
}
