import { isChapterTextId } from '@/utils/chapterTexts'
import { goBack } from '@/utils/goBack'
import type { SyntheticEvent } from 'react'
import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/** Whether the text on show was opened after its chapter, and not from the list of the articles. It belongs to the words then. */
export function useIsAfterChapter() {
  const { pathname, state, search } = useLocation()
  const isFromList = !!(state as { isFromList?: boolean } | null)?.isFromList
  return pathname === '/articles' && !isFromList && isChapterTextId(new URLSearchParams(search).get('id'))
}

/** Leads from an article to the list, and back in the history if the user came from there. */
export function useLeaveArticle() {
  const navigate = useNavigate()
  const { state } = useLocation()
  // The words go on with the next chapter.
  const isAfterChapter = useIsAfterChapter()
  const isFromList = !!(state as { isFromList?: boolean } | null)?.isFromList
  return useCallback(
    (event?: SyntheticEvent) => {
      event?.preventDefault()
      if (isFromList) goBack(navigate, 1)
      else if (isAfterChapter) navigate('/', { replace: true })
      else navigate('/articles', { replace: true })
    },
    [isAfterChapter, isFromList, navigate],
  )
}
