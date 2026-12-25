import type { MutableRefObject } from 'react'
import { useCallback, useRef, useState } from 'react'

/** Like `useState`, with the value also in a ref, for two events that come before the page is drawn again. */
export function useLatestState<T>(): [T | undefined, (value: T | undefined) => void, Readonly<MutableRefObject<T | undefined>>] {
  const [value, setValue] = useState<T>()
  const valueRef = useRef<T>()
  const setLatest = useCallback((value: T | undefined) => {
    valueRef.current = value
    setValue(value)
  }, [])
  return [value, setLatest, valueRef]
}
