import type { WordTyping } from './WordTyping'
import { isKeyLetter } from './WordTyping'
import style from './index.module.css'
import { canMove } from '@/components/ui/motion'
import { memo, useLayoutEffect, useRef } from 'react'

const MAX_SIZE = 46
/** Smaller than this, the word takes a second line instead. */
const MIN_SINGLE_LINE_SIZE = 26
/** Sentences longer than this stay within a few lines. */
const LONG_TEXT_LENGTH = 40
/** The width of a letter with its gap, for a font size of 1. */
const LETTER_WIDTH = 0.66
const SIDE = 14

function toFontSize(text: string, width: number, scale: number): number {
  const room = width - SIDE * 2
  const toFit = (length: number) => room / (length * LETTER_WIDTH)
  const single = toFit(text.length)
  if (single >= MIN_SINGLE_LINE_SIZE) return Math.min(MAX_SIZE * scale, single)
  const longest = Math.max(...text.split(' ').map((part) => part.length))
  return Math.min((text.length > LONG_TEXT_LENGTH ? 22 : 30) * scale, Math.max(18, toFit(longest)))
}

/** Each part keeps the space that follows it, so that a line breaks between the words. */
const splitAtSpaces = (text: string) => text.match(/[^ ]* ?/g)?.filter(Boolean) ?? []

type PhoneWordProps = {
  typing: WordTyping
  /** Another number after every key that changed something. */
  version: number
  width: number
  /** The size that the user has set, for a usual size of 1. */
  scale: number
  isPeeking: boolean
  /** The wrong letter that is on show for a moment. */
  wrong: { at: number; letter: string } | null
  /** Another number every time that the word has to shake. */
  shakeCount: number
  onPeek: (isPeeking: boolean) => void
}

function PhoneWord({ typing, width, scale, isPeeking, wrong, shakeCount, onPeek }: PhoneWordProps) {
  const { text, at, isShown, isStuck } = typing
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (shakeCount === 0 || !canMove()) return
    ref.current?.animate?.(
      [0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 240 },
    )
  }, [shakeCount])

  let start = 0
  return (
    <div
      ref={ref}
      lang="en"
      translate="no"
      data-testid="phone-word"
      className="mx-3 shrink-0 text-center font-mono leading-tight text-gray-600 dark:text-gray-200"
      style={{ fontSize: toFontSize(text, width, scale) }}
      onPointerDown={() => onPeek(true)}
      onPointerUp={() => onPeek(false)}
      onPointerCancel={() => onPeek(false)}
      onPointerLeave={() => onPeek(false)}
    >
      {splitAtSpaces(text).map((part) => {
        const first = start
        start += part.length
        return (
          <span key={first} className="inline-block whitespace-nowrap">
            {part.split('').map((char, offset) => {
              const index = first + offset
              const isWrong = wrong?.at === index
              const isVisible = isShown || isPeeking || index < at || !isKeyLetter(char)
              // From memory, the letter that was typed. A shown word keeps its own.
              const letter = isWrong && !isVisible ? wrong.letter : isVisible ? char : '_'
              const look = isWrong ? style.wrong : index < at ? style.typed : index > at ? '' : isStuck ? style.stuck : style.due
              return (
                <span key={index} data-index={index} className={`${style.letter} ${look}`}>
                  {letter === ' ' ? '\u00a0' : letter}
                </span>
              )
            })}
          </span>
        )
      })}
    </div>
  )
}

export default memo(PhoneWord)
