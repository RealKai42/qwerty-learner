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
  const depth = isPractice(pathname) ? 0 : (state as PageLocationState | null)?.depth
  return { from, depth: typeof depth === 'number' ? depth + 1 : undefined }
}

/**
 * Leads back to the practice that opened this page: the words or the sentences. It goes back in the history, so that
 * the back button of the browser does not open the closed page again.
 */
export function useBackToPractice() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const path = usePracticePath()
  const depth = (state as PageLocationState | null)?.depth
  return useCallback(() => {
    if (depth) goBack(navigate, depth)
    else navigate(path, { replace: true })
  }, [depth, navigate, path])
}
