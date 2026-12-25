import { EASING, canMove } from './ui/motion'
import { useLayoutEffect, useRef } from 'react'

const DURATION = 200

type Slide = { to: string; from: number; startedAt: number }

/** The mark that has just gone, in the page coordinates of what was on show. */
let last: { top: number; slide?: Slide } | undefined

/** The background of the chosen item in the sidebar. Every page has its own sidebar, so a new mark comes from where the last one was. */
export default function SidebarMark({ path }: { path: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const top = element.getBoundingClientRect().top
    let slide: Slide | undefined

    if (last && canMove()) {
      // The page can come while the mark is still on its way, such as after its download. The same slide goes on then.
      const isOnItsWay = last.slide?.to === path && performance.now() - last.slide.startedAt < DURATION
      slide = isOnItsWay ? last.slide : { to: path, from: last.top, startedAt: performance.now() }
    }
    if (slide && slide.from !== top) {
      const animation = element.animate?.(
        { transform: [`translateY(${slide.from - top}px)`, 'none'] },
        { duration: DURATION, easing: EASING },
      )
      if (animation) animation.currentTime = performance.now() - slide.startedAt
    }

    return () => {
      const leaving = { top: element.getBoundingClientRect().top, slide }
      last = leaving
      // Only for a mark that comes in the same update. After a page without the sidebar, nothing slides.
      queueMicrotask(() => {
        if (last === leaving) last = undefined
      })
    }
  }, [path])

  return <span ref={ref} aria-hidden="true" className="absolute inset-0 -z-10 rounded-lg bg-gray-100 dark:bg-gray-800" />
}
