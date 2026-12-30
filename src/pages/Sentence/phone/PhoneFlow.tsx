import { useTextLanguage } from '../textLanguage'
import PhoneFlowWord from './PhoneFlowWord'
import type { PhoneTyper } from './PhoneTyper'
import styles from './flow.module.css'
import { useIsLow } from '@/components/phone/useIsLow'
import { useStableCallback } from '@/hooks/useStableCallback'
import type { SentenceMode } from '@/utils/db/sentences'
import classNames from 'classnames'
import type { ReactNode } from 'react'
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

/** Below the top edge, where the text fades out. */
const TOP = 14
const TOP_BELOW_PINNED = 4
/** Above the lower edge, on top of the height in which it fades out. */
const BOTTOM = 2
/** So much of a line is under its letters, so that it can reach into the edge. */
const SPARE = 8
/** From the end of a sentence to the end of its note. */
const NOTE_HEIGHT = 29
const LONG_TEXT = 110
/** The sentences around the current one that exist. A book has thousands. */
const BEFORE = 2
const AFTER = 4
/** A finger that only brushes the sentence did not ask for the answer, in milliseconds. */
const PEEK_DELAY = 150

export type FlowLine = {
  text: string
  mode: SentenceMode
  zh?: string
  /** The name of the part that begins with it. */
  part?: string
  isParagraph?: boolean
  /** The words that the sentence is for, in lower case. */
  targets?: string[]
  /** Whether it was typed in this round. */
  isPast: boolean
  /** Below the sentence, once it is typed. */
  note?: ReactNode
}

type PhoneFlowProps = {
  typer: PhoneTyper
  getLine: (line: number) => FlowLine
  /** Above the first sentence. */
  heading?: ReactNode
  /** The user touches the sentence after a typed one. While typing, a touch does nothing. */
  onNext: () => void
  onPeek: () => void
}

/** The current sentence always begins at one height. A long one grows down, and the next one makes room. */
export default function PhoneFlow({ typer, getLine, heading, onNext, onPeek }: PhoneFlowProps) {
  const portRef = useRef<HTMLDivElement>(null)
  const flowRef = useRef<HTMLDivElement>(null)
  /** Where the sentences were the last time, by their number. */
  const topsRef = useRef(new Map<number, number>())
  const place = useSyncExternalStore(typer.subscribe, () => typer.place)
  const { line: current, isLineTyped } = typer
  const { mode, zh: currentZh } = getLine(current)
  const isLow = useIsLow()
  const spot = `${current} ${isLow}`
  const [tooLongIn, setTooLongIn] = useState<string>()
  /** Where it has no room below the rows, the Chinese stays in place over them, if it is all there is to go by. */
  const isPinned = mode === 'translation' && (isLow || tooLongIn === spot)

  useLayoutEffect(() => {
    const port = portRef.current
    const flow = flowRef.current
    if (!port || !flow) return
    const getTops = () =>
      new Map(Array.from(flow.querySelectorAll<HTMLElement>('[data-line]'), (line) => [Number(line.dataset.line), line.offsetTop]))
    const move = () => {
      const line = flow.querySelector<HTMLElement>(`[data-line="${current}"]`)
      if (!line) return
      const room = port.clientHeight - parseFloat(getComputedStyle(port).getPropertyValue('--fade')) - BOTTOM
      const edge = isPinned ? TOP_BELOW_PINNED : TOP
      const start = edge - line.offsetTop
      let top = current === 0 && !isPinned ? TOP : start
      // The row that is typed, and the one after it, are always in view.
      const word = line.querySelector<HTMLElement>('[data-current]')
      const sentence = line.querySelector<HTMLElement>('[data-sentence]')
      if (word && sentence) {
        const end = Math.min(word.offsetTop + word.offsetHeight * 2, sentence.offsetHeight)
        top = Math.min(top, room - (line.offsetTop + sentence.offsetTop + end))
        // With room for one row only, it is the one that is typed.
        if (isPinned) top = Math.max(top, -(line.offsetTop + sentence.offsetTop + word.offsetTop))
      }
      const translation = line.querySelector<HTMLElement>('[data-translation]')
      const translationEnd = translation ? line.offsetTop + translation.offsetTop + translation.offsetHeight : 0
      // It is in view as a whole, or not at all, because half of it helps nobody.
      const fits = room - translationEnd >= start
      if (translation && fits) top = Math.min(top, room - translationEnd)
      else if (translation && mode === 'translation') setTooLongIn(spot)
      // The heading is not cut in half either.
      if (current === 0 && top < TOP) top = Math.min(top, start)
      // At the end, the translation and the note in the gap below it are what is to be read.
      const note = line.querySelector<HTMLElement>('[data-end]')
      if (isLineTyped && note) {
        const noteHeight = note.querySelector('[data-testid="note"]')?.textContent ? NOTE_HEIGHT : 0
        top = Math.min(top, room - (line.offsetTop + note.offsetTop + note.offsetHeight + noteHeight))
      }
      flow.style.transform = `translateY(${Math.round(top)}px)`
      flow.querySelectorAll<HTMLElement>('[data-translation]').forEach((other) => {
        other.style.visibility = other === translation && top + translationEnd > room + SPARE ? 'hidden' : ''
      })
      topsRef.current = getTops()
    }
    const jump = (transform?: string) => {
      flow.style.transition = 'none'
      if (transform) flow.style.transform = transform
      else move()
      // The browser has to see it before the transition is back.
      flow.getBoundingClientRect()
      flow.style.transition = ''
    }

    // Sentences that came or went above have moved the others. That must not be seen.
    const oldTops = topsRef.current
    const shared = Array.from(getTops()).find(([line]) => oldTops.has(line))
    if (!shared) jump()
    else {
      const [line, top] = shared
      const shift = (oldTops.get(line) ?? top) - top
      if (shift !== 0) jump(`translateY(${new DOMMatrixReadOnly(window.getComputedStyle(flow).transform).m42 + shift}px)`)
      move()
    }

    // The first call comes at once, when nothing has changed.
    let isFirst = true
    const observer = new ResizeObserver(() => {
      if (!isFirst) jump()
      isFirst = false
    })
    observer.observe(port)
    return () => observer.disconnect()
  }, [current, place, isLineTyped, mode, isPinned, spot])

  const peekTimerRef = useRef(0)
  const peek = useStableCallback((isDown: boolean) => {
    window.clearTimeout(peekTimerRef.current)
    if (!isDown) return typer.setPeeking(false)
    if (typer.isLineTyped || !typer.word.isCovered) return
    peekTimerRef.current = window.setTimeout(() => {
      typer.setPeeking(true)
      onPeek()
    }, PEEK_DELAY)
  })
  useEffect(() => () => window.clearTimeout(peekTimerRef.current), [])

  const first = Math.max(0, current - BEFORE)
  return (
    <>
      {isPinned && currentZh !== undefined && (
        <p data-testid="translation" className={styles.pinned}>
          {currentZh}
        </p>
      )}
      <div ref={portRef} className={classNames(styles.port, { [styles.belowPinned]: isPinned })} data-testid="phone-flow">
        <div ref={flowRef} className={styles.flow}>
          {first === 0 && heading && <div className={classNames(styles.heading, { [styles.gone]: current > 0 })}>{heading}</div>}
          {typer.wordsByLine.slice(first, current + AFTER + 1).map((words, offset) => {
            const line = first + offset
            const { text, mode, zh, part, isParagraph, targets, isPast, note } = getLine(line)
            const isCurrent = line === current
            const isNext = isLineTyped && line === current + 1
            const isTyped = typer.isTyped(line)
            return (
              <div
                key={line}
                data-line={line}
                data-testid="sentence"
                data-mode={mode}
                aria-current={isCurrent || undefined}
                data-keep-clear={isCurrent || undefined}
                data-may-cover={isCurrent ? undefined : true}
                className={classNames(styles.line, {
                  [styles.now]: isCurrent,
                  [styles.next]: isNext,
                  [styles.gone]: line < current - 1,
                  [styles.long]: text.length > LONG_TEXT,
                  [styles.paragraph]: isParagraph && line > 0,
                })}
                onClick={isNext ? onNext : undefined}
                onPointerDown={isCurrent ? () => peek(true) : undefined}
                onPointerUp={isCurrent ? () => peek(false) : undefined}
                onPointerCancel={isCurrent ? () => peek(false) : undefined}
                onPointerLeave={isCurrent ? () => peek(false) : undefined}
              >
                {part && <p className={styles.part}>{part}</p>}
                <Words typer={typer} words={words} targets={targets} isPast={isTyped || (isPast && !isCurrent)} />
                <div data-end>
                  {zh !== undefined && !isPinned && (
                    <p
                      data-testid="translation"
                      data-translation
                      className={classNames(styles.translation, {
                        [styles.leading]: mode === 'translation',
                        [styles.secret]: mode === 'dictation' && !isTyped,
                      })}
                    >
                      {zh}
                    </p>
                  )}
                  {note !== undefined && (
                    <div data-testid="note" className={classNames(styles.note, { [styles.noteShown]: isCurrent && isTyped })}>
                      {isCurrent && isTyped && note}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}

type WordsProps = { typer: PhoneTyper; words: PhoneTyper['words']; targets?: string[]; isPast: boolean }

const Words = memo(function Words({ typer, words, targets, isPast }: WordsProps) {
  const language = useTextLanguage()
  return (
    <p lang={language} translate="no" data-sentence className={styles.sentence}>
      {words.map((word, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <PhoneFlowWord
            typer={typer}
            word={word}
            isTarget={!!targets?.includes(word.characters.slice(word.start, word.end).join('').toLowerCase())}
            isPast={isPast}
          />
        </span>
      ))}
    </p>
  )
})
