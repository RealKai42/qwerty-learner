import { useLayoutEffect, useRef, useState } from 'react'

const OVERSCAN = 6

/** Which rows of a long list are in view. Only those are drawn: a list may have 20,000. */
export function useVisibleRows(count: number, rowHeight: number) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ top: 0, height: 600 })
  const measure = () => {
    const element = scrollRef.current
    if (element) setView({ top: element.scrollTop, height: element.clientHeight })
  }
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return {
    scrollRef,
    onScroll: measure,
    first: Math.max(0, Math.floor(view.top / rowHeight) - OVERSCAN),
    last: Math.min(count, Math.ceil((view.top + view.height) / rowHeight) + OVERSCAN),
  }
}
