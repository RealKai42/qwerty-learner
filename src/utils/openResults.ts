/** Held while the results of a chapter are on show, so that a new tab knows of them. The browser lets it go with the tab. */
const LOCK = 'chapterResults'
/** A browser that does not answer must not keep the page away. In milliseconds. */
const MAX_WAIT = 300

/** Tells the other tabs that this one shows the results of a chapter. Returns a function that ends it. */
export function holdResults(): () => void {
  let release: () => void = () => undefined
  const request = () => {
    // Some browsers have no locks, or none in a private window.
    navigator.locks?.request(LOCK, { mode: 'shared' }, () => new Promise<void>((resolve) => (release = resolve))).catch(() => undefined)
  }
  // A refresh asks for the lock before the browser has cleared up the page before it.
  const onHide = () => release()
  const onShow = ({ persisted }: PageTransitionEvent) => persisted && request()
  request()
  window.addEventListener('pagehide', onHide)
  window.addEventListener('pageshow', onShow)
  return () => {
    release()
    window.removeEventListener('pagehide', onHide)
    window.removeEventListener('pageshow', onShow)
  }
}

/** Whether another tab still shows the results of a chapter. */
export async function areResultsOpen(): Promise<boolean> {
  const isHeld = navigator.locks
    ?.query()
    .then(({ held }) => !!held?.some(({ name }) => name === LOCK))
    .catch(() => false)
  return Promise.race([isHeld ?? false, new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), MAX_WAIT))])
}
