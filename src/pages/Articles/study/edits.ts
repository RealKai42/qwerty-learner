import type { IArticleProgress } from '@/utils/db/articles'

type Listener = (progress: IArticleProgress) => void
const listeners = new Map<string, Set<Listener>>()

/** The page of an article has its own copy of the progress, and would save it over what comes later. */
export function subscribeToEdits(id: string, listener: Listener) {
  const ofArticle = listeners.get(id) ?? new Set()
  listeners.set(id, ofArticle.add(listener))
  return () => void ofArticle.delete(listener)
}
export const showEdit = (progress: IArticleProgress) => listeners.get(progress.id)?.forEach((listener) => listener(progress))
