import { createJSONStorage } from 'jotai/utils'
import type { SyncStorage } from 'jotai/vanilla/utils/atomWithStorage'

const jsonStorage = createJSONStorage<unknown>(() => localStorage)

/**
 * The saved value as the first value of an atom. Otherwise the atom starts with the default and gets the saved
 * value after the first render, which restarts a word that the user has begun to type.
 */
export function readStoredValue<T>(key: string, defaultValue: T, storage = jsonStorage as Pick<SyncStorage<T>, 'getItem'>): T {
  try {
    return storage.getItem(key, defaultValue)
  } catch {
    // The browser blocks the storage.
    return defaultValue
  }
}
