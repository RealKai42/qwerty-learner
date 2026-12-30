import type { WordTyping } from './WordTyping'
import { isKeyLetter } from './WordTyping'
import style from './index.module.css'
import { canMove } from '@/components/ui/motion'
import { hasHangul, isHangul } from '@/utils/hangul'
import { memo, useLayoutEffect, useRef } from 'react'

const MAX_SIZE = 46
/** Smaller than this, the word takes a second line instead. */
const MIN_SINGLE_LINE_SIZE = 26
/** Sentences longer than this stay within a few lines. */
const LONG_TEXT_LENGTH = 40
/** The width of a letter with its gap, for a font size of 1. */
const LETTER_WIDTH = 0.66
/** The same for a Korean syllable. */
const HANGUL_WIDTH = 1.05
const SIDE = 14

/** One line has the same height for every word, so that nothing below it moves. */
function toSize(text: string, width: number, scale: number): { fontSize: number; lineHeight: string | number } {
  const room = width - SIDE * 2
  const toFit = (length: number) => room / (length * (hasHangul(text) ? HANGUL_WIDTH : LETTER_WIDTH))
  const single = toFit(text.length)
  if (single >= MIN_SINGLE_LINE_SIZE) return { fontSize: Math.min(MAX_SIZE * scale, single), lineHeight: `${MAX_SIZE * scale * 1.25}px` }
  const longest = Math.max(...text.split(' ').map((part) => part.length))
  return { fontSize: Math.min((text.length > LONG_TEXT_LENGTH ? 22 : 30) * scale, Math.max(18, toFit(longest))), lineHeight: 1.25 }
}

/** Each part keeps the space that follows it, so that a line breaks between the words. */
const splitAtSpaces = (text: string) => text.match(/[^ ]* ?/g)?.filter(Boolean) ?? []

type PhoneWordProps = {
  typing: WordTyping
  /** The language of the word, for the browser. */
  lang?: string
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

function PhoneWord({ typing, lang = 'en', width, scale, isPeeking, wrong, shakeCount, onPeek }: PhoneWordProps) {
  const { text, at } = typing
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (shakeCount === 0 || !canMove()) return
    ref.current?.animate?.(
      [0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: 260 },
    )
  }, [shakeCount])

  let start = 0
  return (
    <div
      ref={ref}
      lang={lang}
      translate="no"
      data-testid="phone-word"
      data-keep-clear
      className="mx-3 shrink-0 text-center font-mono text-secondary-foreground"
      style={toSize(text, width, scale)}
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
              const isTyped = index < (wrong?.at ?? at)
              const isVisible = typing.isLetterShown(index) || isPeeking || isTyped || !isKeyLetter(char)
              // From memory, the letter that was typed. A shown word keeps its own.
              const isHalf = !wrong && typing.isHalf && index === at
              const letter = isWrong && !isVisible ? wrong.letter : isVisible ? char : (isHalf && typing.drawn) || '_'
              const look = isWrong ? style.wrong : isTyped ? style.typed : isHalf && (isVisible || typing.drawn) ? style.half : ''
              return (
                <span key={index} data-index={index} className={`${style.letter} ${isHangul(char) ? style.hangul : ''} ${look}`}>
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
