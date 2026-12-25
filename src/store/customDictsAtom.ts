import { atom } from 'jotai'

/** Goes up when the user has changed one of their dictionaries, so that the practice looks the current one up again. */
export const customDictsVersionAtom = atom(0)
