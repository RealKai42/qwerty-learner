import type { NavigateFunction } from 'react-router-dom'

/** In case the browser has nothing to go back to. */
const TIMEOUT = 1000

let isGoingBack = false

/**
 * Goes back in the history. The browser does it a moment later, and until then the page still takes keys and clicks: a
 * second Esc would go back twice, as far as out of the website.
 */
export function goBack(navigate: NavigateFunction, steps: number) {
  if (isGoingBack) return
  isGoingBack = true
  const finish = () => {
    isGoingBack = false
    window.removeEventListener('popstate', finish)
    window.clearTimeout(timer)
  }
  const timer = window.setTimeout(finish, TIMEOUT)
  window.addEventListener('popstate', finish)
  navigate(-steps)
}
