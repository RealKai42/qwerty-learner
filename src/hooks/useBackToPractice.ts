import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Leads back to the practice that opened this page: the words or the sentences. */
export function useBackToPractice() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const path = state?.from === '/sentences' ? '/sentences' : '/'
  return useCallback(() => navigate(path), [navigate, path])
}
