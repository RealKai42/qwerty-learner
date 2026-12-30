import type { Alphabet, Touch } from './keyLayout'
import { ROW_COUNT, createLayout, learnShift, offset } from './keyLayout'
import { useIsLow } from '@/components/phone/useIsLow'
import { isKeyboardSplitAtom, phoneThumbAtom } from '@/store/phoneAtom'
import { useAtom, useAtomValue } from 'jotai'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

/** Wider pages, of a tablet or of a phone that is unfolded, have larger keys. */
const PHONE_WIDTH = 520
/** From here on, the thumbs do not reach the middle, and the keyboard can be split. The button for it has the same width in its class. */
const MIN_SPLIT_WIDTH = 700
const ROW_HEIGHT = { min: 42, minOnLow: 36, max: 54, maxOnWide: 70 }
/** What the page needs beside the keys, with room around the word, in pixels. */
const REST_HEIGHT = { usual: 390, low: 236 }

/** The keys for this screen, and where the thumb of the user lands on them. */
export function usePhoneKeyboard(alphabet: Alphabet = 'latin') {
  /** The element that is as wide as the keyboard. The page leaves room at the sides for a camera or for rounded corners. */
  const areaRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }))
  useLayoutEffect(() => {
    const area = areaRef.current
    if (!area) return
    const measure = () =>
      setSize((old) => {
        const now = { width: area.clientWidth, height: window.innerHeight }
        return now.width === old.width && now.height === old.height ? old : now
      })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    return () => observer.disconnect()
  }, [])

  const [shift, setShift] = useAtom(phoneThumbAtom)
  const { width, height } = size
  const isLow = useIsLow()
  const isPhoneWidth = width <= PHONE_WIDTH
  const isSplit = useAtomValue(isKeyboardSplitAtom) && width >= MIN_SPLIT_WIDTH
  const layout = useMemo(() => {
    const { unit } = createLayout(width, 0, { isSplit, alphabet })
    const max = isPhoneWidth ? ROW_HEIGHT.max : Math.min(ROW_HEIGHT.maxOnWide, ROW_HEIGHT.max + (unit - PHONE_WIDTH / 10) / 4)
    const [min, rest] = isLow ? [ROW_HEIGHT.minOnLow, REST_HEIGHT.low] : [ROW_HEIGHT.min, REST_HEIGHT.usual]
    // The rows are as high as the ones of the phone, unless the word would have no room above them.
    const rowHeight = Math.floor(Math.max(min, Math.min(max, (height - rest) / ROW_COUNT)))
    // It was learned from the thumb on the keys of a phone. On larger ones, the hand is another one.
    return createLayout(width, rowHeight, {
      isSplit,
      alphabet,
      ...(shift && isPhoneWidth && { shift: [shift[0] * unit, shift[1] * rowHeight] }),
    })
  }, [width, height, shift, isSplit, isPhoneWidth, isLow, alphabet])

  const touchesRef = useRef<Touch[]>([])
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const noteTouch = useCallback(
    (letter: string, { x, y }: { x: number; y: number }) => {
      if (!isPhoneWidth) return
      const [dx, dy] = offset(layoutRef.current, letter, x, y)
      touchesRef.current.push({ dx, dy })
    },
    [isPhoneWidth],
  )
  /** Once, between two words. A keyboard that kept moving would never feel the same. */
  const learn = useCallback(() => {
    if (shift) return
    const learned = learnShift(touchesRef.current)
    if (learned) setShift(learned)
  }, [shift, setShift])

  return { areaRef, layout, width: Math.min(width, PHONE_WIDTH), noteTouch, learn }
}
