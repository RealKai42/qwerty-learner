import { goBack } from '@/utils/goBack'
import type { SyntheticEvent } from 'react'
import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Leads from an article to the list, and back in the history if the user came from there. */
export function useLeaveArticle() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const isFromList = !!(state as { isFromList?: boolean } | null)?.isFromList
  return useCallback(
    (event?: SyntheticEvent) => {
      event?.preventDefault()
      if (isFromList) goBack(navigate, 1)
      else navigate('/articles', { replace: true })
    },
    [isFromList, navigate],
  )
}
