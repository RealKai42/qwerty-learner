import { useEffect, useRef } from 'react'

/** Whether the component is still on the page. What takes a while to prepare must not open after the user has left. */
export function useIsOpenRef() {
  const isOpenRef = useRef(true)
  useEffect(() => {
    isOpenRef.current = true
    return () => {
      isOpenRef.current = false
    }
  }, [])
  return isOpenRef
}
