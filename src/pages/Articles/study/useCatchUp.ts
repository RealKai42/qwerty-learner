import type { Study } from './useStudy'
import { useStableCallback } from '@/hooks/useStableCallback'
import { readSavedProgress } from '@/utils/db/articles'
import { useEffect } from 'react'

/** Another tab can have gone on with the article, or changed it. `isKept`: the page has changes that are not saved yet. */
export function useCatchUp(page: Study, onReload: () => void, isKept = false) {
  const readAgain = useStableCallback(async () => {
    if (document.visibilityState !== 'visible') return
    if (isKept) return (await page.catchUp()) ? undefined : onReload()
    const saved = await readSavedProgress(page.article.id)
    if (saved && saved.usedAt > page.getUsedAt()) onReload()
  })
  useEffect(() => {
    document.addEventListener('visibilitychange', readAgain)
    return () => document.removeEventListener('visibilitychange', readAgain)
  }, [readAgain])
}
