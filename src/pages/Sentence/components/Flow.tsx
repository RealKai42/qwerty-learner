import type { SentenceTyper } from '../SentenceTyper'
import type { SessionItem, SessionPart } from '../session'
import type { Sentence } from '../useSentences'
import { getTarget } from '../useSentences'
import Caret from './Caret'
import styles from './Flow.module.css'
import SentenceSource from './SentenceSource'
import TyperWordView from './TyperWordView'
import classNames from 'classnames'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The current sentence is a little above the middle, where the eyes rest. */
const HEIGHT_OF_CURRENT = 0.44

type FlowProps = {
  typer: SentenceTyper
  items: SessionItem[]
  sentences: Sentence[]
  parts: SessionPart[]
  current: number
  /** The sentences whose last letter is typed. */
  typed: ReadonlySet<number>
  isPaused: boolean
  onChoose: (line: number) => void
}

export default function Flow({ typer, items, sentences, parts, current, typed, isPaused, onChoose }: FlowProps) {
  const portRef = useRef<HTMLDivElement>(null)
  const flowRef = useRef<HTMLDivElement>(null)
  const [isStill, setIsStill] = useState(true)
  const lines = useMemo(() => items.map((_, line) => typer.words.filter((word) => word.line === line)), [items, typer])

  useLayoutEffect(() => {
    const place = () => {
      const line = flowRef.current?.children[current] as HTMLElement | undefined
      if (!portRef.current || !flowRef.current || !line) return
      const top = portRef.current.clientHeight * HEIGHT_OF_CURRENT - line.offsetTop - line.offsetHeight / 2
      flowRef.current.style.transform = `translateY(${Math.round(top)}px)`
    }
    place()
    const observer = new ResizeObserver(place)
    if (portRef.current) observer.observe(portRef.current)
    if (flowRef.current) observer.observe(flowRef.current)
    return () => observer.disconnect()
  }, [current])

  // The first sentence is in its place at once.
  useLayoutEffect(() => {
    const frame = window.requestAnimationFrame(() => window.requestAnimationFrame(() => setIsStill(false)))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return (
    <div ref={portRef} className={styles.port}>
      <div ref={flowRef} className={classNames(styles.flow, { [styles.still]: isStill })}>
        {items.map((item, line) => {
          const distance = Math.abs(line - current)
          return (
            <Line
              key={line}
              typer={typer}
              words={lines[line]}
              item={item}
              sentence={sentences[line]}
              part={item.indexInPart === 0 ? parts[item.part] : undefined}
              isCurrent={line === current}
              isTyped={typed.has(line)}
              isLast={line === items.length - 1}
              isPaused={isPaused}
              className={classNames({
                [styles.far]: distance > 1,
                // The answers of the last part must not stay on show for this one.
                [styles.gone]: distance > 3 || item.part < items[current].part,
              })}
              onChoose={() => onChoose(line)}
            />
          )
        })}
      </div>
    </div>
  )
}

type LineProps = Pick<FlowProps, 'typer' | 'isPaused'> & {
  words: SentenceTyper['words']
  item: SessionItem
  sentence: Sentence
  /** Set for the first sentence of a part. */
  part?: SessionPart
  isCurrent: boolean
  isTyped: boolean
  isLast: boolean
  className: string
  onChoose: () => void
}

function Line({ typer, words, item, sentence, part, isCurrent, isTyped, isLast, isPaused, className, onChoose }: LineProps) {
  const { t } = useTranslation()
  const sentenceRef = useRef<HTMLParagraphElement>(null)
  const target = getTarget(sentence)
  const { mode } = item

  return (
    <div
      data-testid="sentence"
      data-mode={mode}
      aria-current={isCurrent || undefined}
      className={classNames(styles.line, isCurrent ? styles.now : className)}
      onClick={isCurrent ? undefined : onChoose}
    >
      {part && (
        <p className={styles.part}>{t(part.name === 'single' ? `sentence.parts.single.${part.mode}` : `sentence.parts.${part.name}`)}</p>
      )}
      <p ref={sentenceRef} lang="en" translate="no" className={styles.sentence}>
        {words.map((word, index) => (
          <span key={index}>
            {index > 0 && ' '}
            <TyperWordView
              typer={typer}
              word={word}
              isTarget={word.characters.slice(word.start, word.end).join('').toLowerCase() === target}
            />
          </span>
        ))}
        {isCurrent && <Caret typer={typer} sentenceRef={sentenceRef} firstWord={typer.words.indexOf(words[0])} isPaused={isPaused} />}
      </p>
      <p
        data-testid="translation"
        className={classNames(styles.translation, {
          [styles.leading]: mode === 'translation',
          [styles.secret]: mode === 'dictation' && !isTyped,
        })}
      >
        {sentence.zh}
      </p>
      <div data-testid="note" className={classNames(styles.note, { [styles.noteShown]: isTyped })}>
        <span className="truncate">
          <strong translate="no" className="mr-2 font-mono text-[15px] font-semibold text-indigo-600 dark:text-indigo-300">
            {sentence.word.name}
          </strong>
          {sentence.word.trans.join('；')}
        </span>
        <SentenceSource tatoeba={sentence.tatoeba} />
        <span className="flex items-center gap-1.5">
          <Key name={t('sentence.space')} />
          <span>{t(isLast ? 'sentence.showResult' : 'sentence.nextLine')}</span>
        </span>
      </div>
    </div>
  )
}

export function Key({ name }: { name: string }) {
  return (
    <kbd className="inline-flex h-5 items-center rounded border border-gray-200 bg-gray-50 px-1.5 font-sans text-xs text-gray-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-300">
      {name}
    </kbd>
  )
}
