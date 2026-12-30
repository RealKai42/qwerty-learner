import { useSyncExternalStore } from 'react'

function createHook(query: string) {
  const list = window.matchMedia(query)
  const subscribe = (onChange: () => void) => {
    // Safari before 14 has no addEventListener here.
    list.addEventListener?.('change', onChange)
    return () => list.removeEventListener?.('change', onChange)
  }
  return () => useSyncExternalStore(subscribe, () => list.matches)
}

/** Whether the phone lies on its side. The page then leaves out what is not needed for typing. `low:` stands for it in a class. */
export const useIsLow = createHook('(orientation: landscape) and (max-height: 480px)')

/** Whether every line above the keys has to be small. `tight:` stands for it in a class. */
export const useIsTight = createHook('(orientation: landscape) and (max-height: 339px)')

/** Whether not even the word has room above the keys. */
export const useIsTooLow = createHook('(orientation: landscape) and (max-height: 299px)')

/** Whether an upright phone is so small that a word with two lines needs smaller ones, as the first iPhone SE. */
export const useIsShort = createHook('(orientation: portrait) and (max-height: 499px)')

/** Whether a sheet or a dialog has room for its buttons only, as on a small phone with the bars of the browser. */
export const useIsLowDialog = createHook('(max-height: 560px)')
