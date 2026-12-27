import { canMove } from '@/components/ui/motion'
import { useLayoutEffect, useRef } from 'react'

const DURATION = 900

type NumberTickerProps = {
  value: number
  format?: (value: number) => string
}

/** A number that counts up to its value once, when it comes into view: fast at first, then slowly to the end. */
export default function NumberTicker({ value, format = String }: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const formatRef = useRef(format)
  formatRef.current = format

  useLayoutEffect(() => {
    const element = ref.current
    // Only the text changes, not its node, which belongs to React.
    const text = element?.firstChild
    if (!element || !text || !canMove() || !(value > 0)) return
    const decimals = `${value}`.split('.')[1]?.length ?? 0
    const show = (current: number) => (text.nodeValue = formatRef.current(current))
    const end = () => {
      show(value)
      element.style.minWidth = ''
    }
    let frame = 0
    // What is beside the number stays in its place while the number gets longer.
    element.style.minWidth = `${element.getBoundingClientRect().width}px`
    show(0)
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      const start = performance.now()
      const tick = () => {
        const progress = Math.min(1, (performance.now() - start) / DURATION)
        if (progress === 1) return end()
        show(Number((value * (1 - (1 - progress) ** 4)).toFixed(decimals)))
        frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      end()
    }
  }, [value])

  return (
    <span ref={ref} className="inline-block tabular-nums">
      {format(value)}
    </span>
  )
}
