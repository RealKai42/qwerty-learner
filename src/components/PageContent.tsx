import { fadeIn } from './ui/motion'
import type { ReactNode } from 'react'
import { useLayoutEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

/** The page that was shown last, also by another `PageContent`. */
let shownPath: string | undefined

type PageContentProps = {
  className: string
  /** Whether the content is there. The fade waits for it. */
  isReady?: boolean
  children: ReactNode
}

/** What is beside the sidebar. It fades in when it takes the place of another page, not on the first visit. */
export default function PageContent({ className, isReady = true, children }: PageContentProps) {
  const { pathname } = useLocation()
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!isReady) return
    if (shownPath !== undefined && shownPath !== pathname) fadeIn(ref.current, 0.4, 100)
    shownPath = pathname
  }, [pathname, isReady])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
