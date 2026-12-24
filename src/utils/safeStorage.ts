/** Values that the browser did not take. They last until the page is closed. */
const unsaved = new Map<string, string>()
const listeners = new Set<() => void>()

function setUnsaved(key: string, value: string | undefined) {
  const wasFailing = unsaved.size > 0
  value === undefined ? unsaved.delete(key) : unsaved.set(key, value)
  if (wasFailing !== unsaved.size > 0) listeners.forEach((listener) => listener())
}

/**
 * localStorage that never throws. Reading it fails when the browser blocks the storage, and writing also when it is
 * full. Either would stop the whole page.
 */
export const safeStorage = {
  getItem(key: string): string | null {
    const value = unsaved.get(key)
    if (value !== undefined) return value
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
      setUnsaved(key, undefined)
    } catch {
      setUnsaved(key, value)
    }
  },
  removeItem(key: string) {
    setUnsaved(key, undefined)
    try {
      localStorage.removeItem(key)
    } catch {
      // There is nothing to remove.
    }
  },
}

/** Whether something was not saved, for `useSyncExternalStore`. */
export const isStorageFailing = () => unsaved.size > 0

export function subscribeToStorageFailure(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// What another tab has saved is newer.
window.addEventListener('storage', ({ key }) => {
  const keys = key === null ? Array.from(unsaved.keys()) : [key]
  keys.forEach((item) => setUnsaved(item, undefined))
})
