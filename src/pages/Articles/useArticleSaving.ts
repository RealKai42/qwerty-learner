import { getArticlesVersion, hasArticleSaveFailed, saveUnsavedArticles, subscribeToArticles } from '@/utils/db/articles'
import { useEffect, useSyncExternalStore } from 'react'

/** Whether something is only in memory. What was left from the last visit is saved now. */
export function useArticleSaving() {
  const version = useSyncExternalStore(subscribeToArticles, getArticlesVersion)
  const hasFailed = useSyncExternalStore(subscribeToArticles, hasArticleSaveFailed)
  useEffect(() => {
    saveUnsavedArticles()
  }, [])
  return { version, hasFailed, retry: saveUnsavedArticles }
}
