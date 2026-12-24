import { createSafeJSONStorage } from './atomWithSafeStorage'
import { safeStorage } from '@/utils/safeStorage'

/**
 * A storage for one atom that keeps the identity of its value. An atom reads the storage again when a page starts to
 * use it, and a plain JSON storage then returns a new copy, even when nothing changed. For the words of a practice, a
 * copy counts as another list: it restarts the word that is already on show, and the letters typed until then are lost.
 */
export function createSameValueStorage<T>() {
  const storage = createSafeJSONStorage<T>()
  let last: { json: string; value: T } | undefined

  return {
    ...storage,
    getItem: (key: string, initialValue: T): T => {
      const json = safeStorage.getItem(key)
      if (last && json === last.json) return last.value
      const value = storage.getItem(key, initialValue)
      if (json !== null) last = { json, value }
      return value
    },
    setItem: (key: string, value: T) => {
      storage.setItem(key, value)
      last = { json: JSON.stringify(value), value }
    },
  }
}
