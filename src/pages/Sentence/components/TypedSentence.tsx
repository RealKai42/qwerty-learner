import type { SentenceTyper } from '../SentenceTyper'
import { findTargets } from '../findTargets'
import { useTextLanguage } from '../textLanguage'
import Caret from './Caret'
import styles from './Flow.module.css'
import TyperWordView from './TyperWordView'
import { useMemo, useRef } from 'react'

type TypedSentenceProps = {
  typer: SentenceTyper
  words: SentenceTyper['words']
  /** The words and phrases that the sentence is for, in lower case. */
  targets?: string[]
  isCurrent: boolean
  isPaused: boolean
}

/** The English words of a sentence, with the caret where the user types. */
export default function TypedSentence({ typer, words, targets, isCurrent, isPaused }: TypedSentenceProps) {
  const language = useTextLanguage()
  const sentenceRef = useRef<HTMLParagraphElement>(null)
  const found = useMemo(() => findTargets(words, targets), [words, targets])
  return (
    <p ref={sentenceRef} lang={language} translate="no" className={styles.sentence}>
      {words.map((word, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <TyperWordView typer={typer} word={word} isTarget={found.has(index)} />
        </span>
      ))}
      {isCurrent && <Caret typer={typer} sentenceRef={sentenceRef} firstWord={typer.words.indexOf(words[0])} isPaused={isPaused} />}
    </p>
  )
}
