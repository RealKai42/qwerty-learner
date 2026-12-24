import type { SentenceTyper } from '../SentenceTyper'
import styles from './Flow.module.css'
import classNames from 'classnames'
import type { RefObject } from 'react'
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

/** After this time without a key, the caret begins to blink. In milliseconds. */
const IDLE_DELAY = 700

type CaretProps = {
  typer: SentenceTyper
  sentenceRef: RefObject<HTMLElement>
  /** The position of the first word of the sentence in all words. */
  firstWord: number
  isPaused: boolean
}

export default function Caret({ typer, sentenceRef, firstWord, isPaused }: CaretProps) {
  const place = useSyncExternalStore(typer.subscribe, () => `${typer.current}/${typer.word.position}/${typer.isDone}`)
  const caretRef = useRef<HTMLElement>(null)
  const topRef = useRef<number>()
  const [isIdle, setIsIdle] = useState(false)

  useLayoutEffect(() => {
    const move = (isSmooth: boolean) => {
      const caret = caretRef.current
      const { position, characters } = typer.word
      const word = sentenceRef.current?.querySelectorAll<HTMLElement>('[data-word]')[typer.current - firstWord]
      const isAtEnd = position >= characters.length
      const character = word?.children[isAtEnd ? characters.length - 1 : position] as HTMLElement | undefined
      if (!caret || !word || !character) return
      const left = word.offsetLeft + character.offsetLeft + (isAtEnd ? character.offsetWidth : 0)
      const top = word.offsetTop + character.offsetTop
      // It slides along a row, and jumps to the next one.
      caret.classList.toggle(styles.moving, isSmooth && topRef.current === top)
      caret.style.transform = `translate(${left}px, ${top}px)`
      caret.style.height = `${character.offsetHeight}px`
      topRef.current = top
    }
    move(true)
    setIsIdle(false)
    const timer = window.setTimeout(() => setIsIdle(true), IDLE_DELAY)
    const observer = new ResizeObserver(() => move(false))
    if (sentenceRef.current) observer.observe(sentenceRef.current)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [place, typer, sentenceRef, firstWord])

  if (typer.isDone) return null
  return (
    <i
      ref={caretRef}
      aria-hidden="true"
      className={classNames(styles.caret, { [styles.idle]: isIdle && !isPaused, [styles.paused]: isPaused })}
    />
  )
}
