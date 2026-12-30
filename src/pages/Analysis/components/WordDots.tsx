import { useElementWidth } from '../hooks/useElementWidth'
import type { Stage } from '../stats/collect'
import { getStage } from '../stats/collect'
import type { Tip } from './HoverTips'
import { hasMoved, isUnsureTouch, useHideOnTouch, useShowTip } from './HoverTips'
import { isOpenDarkModeAtom } from '@/store'
import { useAtomValue } from 'jotai'
import type { PointerEvent } from 'react'
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

/** The space of one dot, in pixels. */
const MAX_PITCH = 22
const MIN_PITCH = 4
const MAX_HEIGHT = 300

function getLayout(count: number, width: number) {
  let pitch = MAX_PITCH
  while (pitch > MIN_PITCH && Math.ceil(count / Math.floor(width / pitch)) * pitch > MAX_HEIGHT) pitch -= 0.5
  const columns = Math.max(1, Math.floor(width / pitch))
  // The last column ends with the text around it.
  const size = width / columns
  return { columns, size, height: Math.ceil(count / columns) * size }
}

type WordDotsProps<T> = {
  label: string
  words: T[]
  getTip: (word: T) => Tip
  /** The others are faint. */
  stage?: Stage
}

/** One dot for every word or sentence, in the order in which they were practiced first. */
export default function WordDots<T extends { step: number } | { stage: Stage }>({ label, words, getTip, stage }: WordDotsProps<T>) {
  const showTip = useShowTip()
  const isDarkMode = useAtomValue(isOpenDarkModeAtom)
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const width = useElementWidth(boxRef)
  const [hovered, setHovered] = useState<number>()
  /** Where the dots were when one of them was hovered. */
  const startRef = useRef<DOMRect>()
  const hide = useCallback(() => setHovered(undefined), [])
  const onScroll = useCallback(() => {
    if (!boxRef.current || !startRef.current || hasMoved(boxRef.current, startRef.current)) hide()
  }, [hide])
  useHideOnTouch(hovered !== undefined, hide, onScroll)
  const { columns, size, height } = useMemo(() => getLayout(words.length, width || 1), [words.length, width])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || width === 0) return

    const draw = () => {
      const scale = window.devicePixelRatio || 1
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      context.scale(scale, scale)
      const style = getComputedStyle(canvas)
      const colors = [0, 1, 2].map((stage) => style.getPropertyValue(`--stage-${stage}`).trim())
      words.forEach((word, i) => {
        const wordStage = 'stage' in word ? word.stage : getStage(word)
        context.globalAlpha = stage === undefined || stage === wordStage ? 1 : 0.15
        context.fillStyle = colors[wordStage]
        context.beginPath()
        context.arc(((i % columns) + 0.5) * size, (Math.floor(i / columns) + 0.5) * size, size * 0.38, 0, Math.PI * 2)
        context.fill()
      })
    }
    draw()
    // The dark class is set by the app after this effect.
    const frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [words, stage, width, height, columns, size, isDarkMode])

  const onPointerMove = (event: PointerEvent) => {
    if (isUnsureTouch(event)) return
    const box = event.currentTarget.getBoundingClientRect()
    const column = Math.min(Math.floor((event.clientX - box.left) / size), columns - 1)
    const index = Math.floor((event.clientY - box.top) / size) * columns + column
    const word = words[index]
    startRef.current = box
    setHovered(word && index)
    // Without a word, the event goes on and hides the tip.
    if (word) showTip(event, getTip(word))
  }

  return (
    <div
      ref={boxRef}
      className="relative mt-5"
      style={{ height }}
      onPointerMove={onPointerMove}
      onPointerDown={onPointerMove}
      onPointerUp={onPointerMove}
      onPointerLeave={(event) => event.pointerType !== 'touch' && setHovered(undefined)}
    >
      <canvas ref={canvasRef} role="img" aria-label={label} className="absolute inset-0 block" style={{ width: '100%', height }} />
      {hovered !== undefined && (
        <span
          className="pointer-events-none absolute rounded-full ring-2 ring-gray-900 dark:ring-white"
          style={{
            left: (hovered % columns) * size + size * 0.1,
            top: Math.floor(hovered / columns) * size + size * 0.1,
            width: size * 0.8,
            height: size * 0.8,
          }}
        />
      )}
    </div>
  )
}
