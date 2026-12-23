import { useEffect, useState } from 'react'

const isPhoneWidth = () => window.innerWidth <= 600

/** Whether the window is too narrow for practice. The site shows its introduction instead. */
export function useIsPhoneWidth(): boolean {
  const [isNarrow, setIsNarrow] = useState(isPhoneWidth)

  useEffect(() => {
    // Routes already switch on this flag. Reloading here drops the
    // current practice and, on GitHub Pages, leaves the basename.
    const handleResize = () => setIsNarrow(isPhoneWidth())
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return isNarrow
}
