import type { RefObject } from 'react'
import { useLayoutEffect, useState } from 'react'

type Box = { left: number; top: number; right: number; bottom: number }

/** What a message must not cover: it takes the clicks, and the word that is typed has to stay in view. */
const CONTROLS =
  'button, a[href], input, select, textarea, [contenteditable=true], [role=button], [role=radio], [role=switch], [role=slider], [data-keep-clear]'

/** In px, to the edges of the window and to what is around it. */
const MARGIN = 8
const STEP = 4
/** What a px² of these counts when it is covered: a button stays where it is, what scrolls can be moved out, and text is only read. */
const COST = { control: 1000, scrolling: 200, text: 20 }
/** What a px away from the usual place counts, so that it does not go far for a little of a long text. */
const DISTANCE_COST = 10
/** What the space around the message counts, next to the message itself. */
const MARGIN_COST = 0.01
/** How often the page is looked at, in ms, because it goes on under the message. */
const INTERVAL = 250
/** How long the page may still find its own places after the message has come, in ms. Until then, no place is kept. */
const SETTLING = 600

const getArea = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))

/** The part of something that is in view, and whether it is in an area that scrolls. */
function measure({ left, top, right, bottom }: Box, parent: Element | null) {
  const box = { left, top, right, bottom }
  let scrolls = false
  // The page itself does not cut anything. On a phone, it has no height, because all of it is fixed.
  for (let area = parent; area && area !== document.body; area = area.parentElement) {
    const { overflowY } = getComputedStyle(area)
    if (overflowY === 'visible') continue
    if (overflowY !== 'hidden' && overflowY !== 'clip') scrolls ||= area.scrollHeight > area.clientHeight
    const edge = area.getBoundingClientRect()
    box.top = Math.max(box.top, edge.top)
    box.bottom = Math.min(box.bottom, edge.bottom)
    box.left = Math.max(box.left, edge.left)
    box.right = Math.min(box.right, edge.right)
  }
  return { box, scrolls }
}

/** Lines that were typed can still be there without being seen. An old browser does not say so. */
type Checkable = Element & { checkVisibility?: (options: { opacityProperty: boolean }) => boolean }
const isTransparent = (element: Checkable | null) => element?.checkVisibility?.({ opacityProperty: true }) === false

/** What the message could cover in this part of the page. */
function findObstacles(root: Element, toast: Element) {
  const obstacles: { box: Box; cost: number }[] = []
  const add = (rect: Box, parent: Element | null, isControl: boolean) => {
    if (rect.right <= rect.left || rect.bottom < 0 || rect.top > window.innerHeight) return
    const { box, scrolls } = measure(rect, parent)
    obstacles.push({ box, cost: isControl ? (scrolls ? COST.scrolling : COST.control) : COST.text })
  }
  root.querySelectorAll(CONTROLS).forEach((element) => {
    if (toast.contains(element) || getComputedStyle(element).visibility === 'hidden') return
    add(element.getBoundingClientRect(), element.parentElement, true)
  })
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  while (texts.nextNode()) {
    const text = texts.currentNode
    if (!text.nodeValue?.trim() || toast.contains(text) || isTransparent(text.parentElement)) continue
    // Lines that come later, which are pale.
    if (text.parentElement?.closest('[data-may-cover]')) continue
    range.selectNodeContents(text)
    add(range.getBoundingClientRect(), text.parentElement, false)
  }
  return obstacles
}

function findPlace(toast: HTMLElement, distance: number, current: number | undefined) {
  // Not its place on the way in, which is still moving.
  const { left, width } = toast.getBoundingClientRect()
  const height = toast.offsetHeight
  const lowest = window.innerHeight - height - MARGIN
  const preferred = Math.min(lowest, Math.max(MARGIN, window.innerHeight - distance - height))
  const toBox = (top: number, margin: number): Box => ({
    left: left - margin,
    top: top - margin,
    right: left + width + margin,
    bottom: top + height + margin,
  })

  // An open dialog takes the page behind it away from the clicks.
  const dialogs = document.querySelectorAll('[role=dialog]:not([data-state=closed])')
  const obstacles = findObstacles(dialogs[dialogs.length - 1] ?? document.body, toast)
  const getCovered = (top: number) =>
    obstacles.reduce((sum, { box, cost }) => sum + (getArea(toBox(top, 0), box) + getArea(toBox(top, MARGIN), box) * MARGIN_COST) * cost, 0)
  const getCost = (top: number) => getCovered(top) + Math.abs(top - preferred) * DISTANCE_COST

  // It does not move without a reason.
  let best = current === undefined ? preferred : Math.min(lowest, Math.max(MARGIN, current))
  if (getCovered(best) === 0) return best
  let cost = getCost(best)
  // Further away, the way alone counts more.
  for (let offset = 0; offset * DISTANCE_COST < cost && offset < window.innerHeight; offset += STEP) {
    for (const top of [preferred - offset, preferred + offset]) {
      if (top < MARGIN || top > lowest) continue
      const other = getCost(top)
      if (other < cost) {
        best = top
        cost = other
      }
    }
  }
  return best
}

/**
 * Finds a place for a message that can come up on any page: the nearest one to `distance` px over the lower edge of the
 * window, or to the upper edge of an element, where it covers nothing that can be pressed. Returns its `top`.
 */
export function useFreePlace(ref: RefObject<HTMLElement>, distance: number | RefObject<HTMLElement>, key: unknown) {
  const [top, setTop] = useState<number>()
  useLayoutEffect(() => {
    if (!key) return
    let current: number | undefined
    const startedAt = performance.now()
    const place = () => {
      if (performance.now() - startedAt < SETTLING) current = undefined
      if (ref.current) {
        const above = typeof distance === 'number' ? distance : window.innerHeight - (distance.current?.getBoundingClientRect().top ?? 0)
        current = findPlace(ref.current, above, current)
      }
      setTop(current)
    }
    place()
    // What came together with the message may only now be where it belongs.
    const frame = requestAnimationFrame(place)
    const timer = window.setInterval(place, INTERVAL)
    window.addEventListener('resize', place)
    return () => {
      cancelAnimationFrame(frame)
      window.clearInterval(timer)
      window.removeEventListener('resize', place)
    }
  }, [ref, distance, key])
  return top
}
