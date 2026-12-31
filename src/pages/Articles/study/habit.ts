import { isTypedBefore } from '../article'
import { studyConfigAtom } from '@/store/studyAtom'
import { readAllProgress, readArticleTexts } from '@/utils/db/articles'
import { getDefaultStore } from 'jotai'

/** Someone who has typed articles of their own before there were words to learn goes on with that, with as few keys. */
export async function learnHabit() {
  const store = getDefaultStore()
  if (store.get(studyConfigAtom).isWithoutWords !== null) return
  const [texts, all] = await Promise.all([readArticleTexts(), readAllProgress()])
  const own = new Set(texts.map(({ id }) => id))
  const isTypist = all.some((progress) => own.has(progress.id) && !progress.study?.words.length && isTypedBefore(progress))
  store.set(studyConfigAtom, (old) => ({ ...old, isWithoutWords: isTypist, ...(isTypist && { view: 'type' as const }) }))
}
