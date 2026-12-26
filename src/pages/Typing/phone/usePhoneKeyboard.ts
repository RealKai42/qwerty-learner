import type { Touch } from './keyLayout'
import { ROWS, createLayout, learnShift, offset } from './keyLayout'
import { phoneThumbAtom } from '@/store/phoneAtom'
import { useAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const MAX_WIDTH = 520
const ROW_HEIGHT = { min: 42, max: 54 }
/** What the page needs beside the keys, with three lines of meaning, in pixels. */
const REST_HEIGHT = 306

const readSize = () => ({ width: Math.min(window.innerWidth, MAX_WIDTH), height: window.innerHeight })

/** The keys for this screen, and where the thumb of the user lands on them. */
export function usePhoneKeyboard() {
  const [size, setSize] = useState(readSize)
  useEffect(() => {
    const onResize = () =>
      setSize((old) => {
        const now = readSize()
        return now.width === old.width && now.height === old.height ? old : now
      })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const [shift, setShift] = useAtom(phoneThumbAtom)
  const { width, height } = size
  const layout = useMemo(() => {
    // The rows are as high as the ones of the phone, unless the meaning would not fit above them.
    const rowHeight = Math.floor(Math.max(ROW_HEIGHT.min, Math.min(ROW_HEIGHT.max, (height - REST_HEIGHT) / ROWS.length)))
    const unit = createLayout(width, rowHeight).unit
    return createLayout(width, rowHeight, shift ? [shift[0] * unit, shift[1] * rowHeight] : [0, 0])
  }, [width, height, shift])

  const touchesRef = useRef<Touch[]>([])
  const layoutRef = useRef(layout)
  layoutRef.current = layout
  const noteTouch = useCallback((letter: string, { x, y }: { x: number; y: number }) => {
    const [dx, dy] = offset(layoutRef.current, letter, x, y)
    touchesRef.current.push({ dx, dy })
  }, [])
  /** Once, between two words. A keyboard that kept moving would never feel the same. */
  const learn = useCallback(() => {
    if (shift) return
    const learned = learnShift(touchesRef.current)
    if (learned) setShift(learned)
  }, [shift, setShift])

  return { layout, width, noteTouch, learn }
}
