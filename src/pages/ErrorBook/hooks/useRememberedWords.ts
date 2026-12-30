import { readRememberedWords } from '@/utils/review'
import type { MouseEvent } from 'react'
import { useCallback, useRef, useState } from 'react'

/** The list waits this long for the words, in milliseconds. After that, it is on show without them. */
const PATIENCE = 150
/** A tap this soon after the rows have moved was meant for the row that was there before, in milliseconds. */
const LATE_TAP = 400

const wait = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time))

/** Whether the user is at a row, or goes through the words in their details. The list itself has the focus from the start. */
function isInUse(list: HTMLElement | null) {
  if (!list) return false
  const { activeElement } = document
  if (document.querySelector('[role=dialog]')) return true
  return list.scrollTop > 0 || list.matches(':hover') || (activeElement !== list && list.contains(activeElement))
}

/**
 * The words that go behind the others. Working them out reads all of the practice records, which takes seconds after years
 * of practice. The list does not wait for that, and its rows do not move away from under the pointer.
 */
export function useRememberedWords() {
  const [words, setWords] = useState<ReadonlySet<string>>(new Set())
  const listRef = useRef<HTMLUListElement | null>(null)
  const waitingRef = useRef<ReadonlySet<string>>()
  const readRef = useRef<Promise<void>>(Promise.resolve())
  /** Where the rows were before they made room for the words, and when that was. */
  const beforeRef = useRef<{ time: number; tops: Map<Element, number> }>()

  /** Call when the rows change anyway. */
  const apply = useCallback(() => {
    if (!waitingRef.current) return
    setWords(waitingRef.current)
    waitingRef.current = undefined
  }, [])

  const applyUnlessInUse = useCallback(() => {
    if (!waitingRef.current || isInUse(listRef.current)) return
    if (listRef.current) {
      const rows = Array.from(listRef.current.children) as HTMLElement[]
      beforeRef.current = { time: performance.now(), tops: new Map(rows.map((row) => [row, row.offsetTop])) }
    }
    apply()
  }, [apply])

  /** Resolves when the list can be shown. */
  const load = useCallback(() => {
    const read = readRememberedWords().then(
      (words) => {
        // A later read has more records.
        if (readRef.current !== read) return
        waitingRef.current = words
        applyUnlessInUse()
      },
      // Without them, the list is still there, only in the order of the mistakes.
      (error) => console.error('Failed to read the remembered words:', error),
    )
    readRef.current = read
    return Promise.race([read, wait(PATIENCE)])
  }, [applyUnlessInUse])

  const ignoreLateTap = useCallback((event: MouseEvent) => {
    const before = beforeRef.current
    if (!before || performance.now() - before.time >= LATE_TAP) return
    const row = Array.from(event.currentTarget.children).find((child) => child.contains(event.target as Node)) as HTMLElement | undefined
    // Most of the time, no row has moved, or only the ones further down.
    if (row && before.tops.get(row) !== row.offsetTop) event.stopPropagation()
  }, [])

  return { words, load, apply, listRef, listProps: { onMouseLeave: applyUnlessInUse, onClickCapture: ignoreLateTap } }
}
