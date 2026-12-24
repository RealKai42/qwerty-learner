import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export type PracticePath = '/' | '/sentences'

/** The practice on show, or the one that this page was opened from. It is kept from page to page. */
export function usePracticePath(): PracticePath {
  const { pathname, state } = useLocation()
  return pathname === '/sentences' || (pathname !== '/' && (state?.from === '/sentences' || state?.isForSentences === true))
    ? '/sentences'
    : '/'
}

/** Leads back to the practice that opened this page: the words or the sentences. */
export function useBackToPractice() {
  const navigate = useNavigate()
  const path = usePracticePath()
  return useCallback(() => navigate(path), [navigate, path])
}
