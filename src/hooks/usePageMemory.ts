import type { Dispatch, SetStateAction } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

/** Lasts until the tab is refreshed or closed. */
const memory = new Map<string, unknown>()

/** Like `useState`, for what a page still shows after a look at another page. */
export function usePageMemory<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial))
  useEffect(() => {
    memory.set(key, value)
  }, [key, value])
  return [value, setValue]
}

/**
 * For the part of a page that scrolls. It comes back where it was left, as long as it shows the same `content`, and
 * gets the focus, so that the keys scroll it.
 */
export function useScrollMemory<T extends HTMLElement>(key: string, content = '') {
  const removeRef = useRef<() => void>()

  return useCallback(
    (element: T | null) => {
      removeRef.current?.()
      removeRef.current = undefined
      if (!element) return

      const saved = memory.get(`${key}/scroll`) as { content: string; top: number } | undefined
      const isRestored = saved?.content === content
      if (isRestored) element.scrollTop = saved.top
      const onScroll = () => memory.set(`${key}/scroll`, { content, top: element.scrollTop })
      onScroll()
      element.addEventListener('scroll', onScroll, { passive: true })
      // A part above that measures itself is still at its wrong height here, and Firefox moves the page along with it.
      const frame = requestAnimationFrame(() => isRestored && (element.scrollTop = saved.top))
      removeRef.current = () => {
        cancelAnimationFrame(frame)
        element.removeEventListener('scroll', onScroll)
      }

      if (document.activeElement === document.body) element.focus({ preventScroll: true })
    },
    [key, content],
  )
}
