/**
 * Older browsers get the features they lack. The others do not download them.
 *
 * `structuredClone` is the newest feature that the app uses: Chrome 98, Safari 15.4 and Firefox 94.
 * Check for a newer one here too before using it.
 */
export async function loadPolyfills() {
  if (typeof window.structuredClone === 'function') return
  try {
    await import('react-app-polyfill/stable')
  } catch (error) {
    // The page is still shown. It says so itself when it cannot work.
    console.error('Failed to load the polyfills:', error)
  }
}
