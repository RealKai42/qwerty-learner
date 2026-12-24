import { safeStorage } from '@/utils/safeStorage'
import { atomWithStorage, createJSONStorage } from 'jotai/utils'
import type { SyncStorage } from 'jotai/vanilla/utils/atomWithStorage'

/** A JSON storage that works without the storage of the browser, and follows the changes in other tabs. */
export function createSafeJSONStorage<T>(): SyncStorage<T> {
  const { getItem, setItem, removeItem } = createJSONStorage<T>(() => safeStorage)

  return {
    getItem,
    setItem,
    removeItem,
    // The library only follows the storage of the browser itself.
    subscribe: (key, callback, initialValue) => {
      const onStorage = (event: StorageEvent) => {
        if (event.key !== key) return
        let value = initialValue
        try {
          value = JSON.parse(event.newValue ?? '')
        } catch {
          // The value was removed.
        }
        callback(value)
      }
      window.addEventListener('storage', onStorage)
      return () => window.removeEventListener('storage', onStorage)
    },
  }
}

const storage = createSafeJSONStorage<unknown>()

/** `atomWithStorage` for a value in localStorage. When the browser does not save the value, it lasts until the page is closed. */
export default function atomWithSafeStorage<T>(key: string, initialValue: T) {
  return atomWithStorage(key, initialValue, storage as SyncStorage<T>)
}
