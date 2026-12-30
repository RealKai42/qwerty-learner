import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

/** The heights of a usual word of the dictionaries, in pixels, at the usual size of the text. */
const WORD = 58
/** How the word is written, over the letters to type. See `PhoneNotation`. */
export const NOTATION = 58
const SOUND = { usual: 44, low: 32 }
const MEANING = 37
/** The sentence takes two lines on a phone, and one on a wider page. */
const EXAMPLE = { narrow: 76, wide: 52 }
const WIDE = 600
/** With less room around it, the example stays out, and the rest is in the middle. */
const MIN_ROOM = 16

type UseWordTopOptions = {
  /** Where the word and all about it are. */
  areaRef: RefObject<HTMLElement>
  isLow: boolean
  wordScale: number
  textScale: number
  hasExample: boolean
  hasNotation: boolean
}

/** The room above the word, with which a usual word and what belongs to it are in the middle. It is the same for all words, so that they do not jump. */
export function useWordTop({ areaRef, isLow, wordScale, textScale, hasExample, hasNotation }: UseWordTopOptions) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const area = areaRef.current
    if (!area) return
    const measure = () => setSize({ width: area.clientWidth, height: area.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    return () => observer.disconnect()
  }, [areaRef])

  const short = (WORD + (hasNotation ? NOTATION : 0)) * wordScale + (isLow ? SOUND.low : SOUND.usual) + MEANING * textScale
  const full = short + (width >= WIDE ? EXAMPLE.wide : EXAMPLE.narrow) * textScale
  const hasRoom = hasExample && height - full >= MIN_ROOM * 2
  return Math.max(0, Math.round((height - (hasRoom ? full : short)) / 2))
}
