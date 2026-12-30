import { goBack } from '@/utils/goBack'
import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

const PRACTICE_PATHS = ['/', '/sentences', '/articles'] as const

export type PracticePath = (typeof PRACTICE_PATHS)[number]

const isPractice = (path: unknown): path is PracticePath => PRACTICE_PATHS.some((other) => other === path)

/** What a page beside the practice knows about the way it was opened. The browser keeps it over a refresh. */
export type PageLocationState = {
  from?: PracticePath
  /** How many steps the practice lies behind in the history. Unknown when the address was typed in. */
  depth?: number
  /** How many steps the cards lie behind, for a page that was opened from them: the gallery, or the list of the learned words. */
  cardsDepth?: number
}

/** The practice on show, or the one that this page was opened from. It is kept from page to page. */
export function usePracticePath(): PracticePath {
  const { pathname, state } = useLocation()
  if (isPractice(pathname)) return pathname
  const from = (state as PageLocationState | null)?.from
  return isPractice(from) ? from : '/'
}

/** The state for a link to a page beside the practice, so that the page leads back to it. */
export function useNextPageState(): PageLocationState {
  const { pathname, state } = useLocation()
  const from = usePracticePath()
  const { depth: stateDepth, cardsDepth } = (state as PageLocationState | null) ?? {}
  const depth = isPractice(pathname) ? 0 : stateDepth
  return {
    from,
    depth: typeof depth === 'number' ? depth + 1 : undefined,
    // Only within the gallery. Any other page has nothing to do with the cards.
    ...(pathname === '/gallery' && typeof cardsDepth === 'number' && { cardsDepth: cardsDepth + 1 }),
  }
}

/** Pages between the cards and the gallery: the list of the learned words, and what the gallery opens. */
const PAGES_AFTER_CARDS = ['/learned-words', '/import-dict', '/own-dict']

/** The state for a link to the gallery. From the cards, or a page that was opened from them, a chosen dictionary leads back to the cards. */
export function useGalleryState(): PageLocationState {
  const { pathname, state } = useLocation()
  const nextPageState = useNextPageState()
  if (pathname === '/memorize') return { ...nextPageState, cardsDepth: 1 }
  const { cardsDepth } = (state as PageLocationState | null) ?? {}
  if (PAGES_AFTER_CARDS.includes(pathname) && typeof cardsDepth === 'number') return { ...nextPageState, cardsDepth: cardsDepth + 1 }
  return nextPageState
}

/**
 * Leads back to the practice that opened this page: the words or the sentences, or from the gallery to the cards. It goes back in the history, so that
 * the back button of the browser does not open the closed page again.
 */
export function useBackToPractice() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const path = usePracticePath()
  const { depth, cardsDepth } = (state as PageLocationState | null) ?? {}
  return useCallback(() => {
    if (cardsDepth) goBack(navigate, cardsDepth)
    else if (depth) goBack(navigate, depth)
    else navigate(path, { replace: true })
  }, [cardsDepth, depth, navigate, path])
}
