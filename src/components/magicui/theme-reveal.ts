import { EASING, canMove } from '@/components/ui/motion'
import { flushSync } from 'react-dom'

type ViewTransition = { ready: Promise<void> }
type DocumentWithTransitions = Document & { startViewTransition?: (update: () => void) => ViewTransition }

let lastPress = { x: 0, y: 0, at: -Infinity }
window.addEventListener('pointerdown', ({ clientX: x, clientY: y, timeStamp: at }) => (lastPress = { x, y, at }), true)

/** The other theme spreads over the page in a circle, from the switch that was pressed. Elsewhere it is there at once. */
export function revealTheme(change: () => void) {
  const { startViewTransition } = document as DocumentWithTransitions
  if (!startViewTransition || !canMove()) return change()
  const { innerWidth: width, innerHeight: height } = window
  // Without a pointer, the change comes from the buttons at the top.
  const { x, y } = performance.now() - lastPress.at < 2000 ? lastPress : { x: width, y: 0 }
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  const transition = startViewTransition.call(document, () => flushSync(change))
  transition.ready.then(
    () =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 450, easing: EASING, pseudoElement: '::view-transition-new(root)' },
      ),
    // The browser skips it, for example in a page that is out of sight. The theme has changed all the same.
    () => undefined,
  )
}
