import { createJSONStorage } from 'jotai/utils'

const storage = createJSONStorage<unknown>(() => localStorage)

/**
 * The saved value as the first value of an atom. Otherwise the atom starts with the default and gets the saved
 * value after the first render, which restarts a word that the user has begun to type.
 */
export function readStoredValue<T>(key: string, defaultValue: T): T {
  try {
    return storage.getItem(key, defaultValue) as T
  } catch {
    // The browser blocks the storage.
    return defaultValue
  }
}
