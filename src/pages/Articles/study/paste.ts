import { loadArticle, toArticleName, touch } from '../article'
import { describeRemoved } from '../describeRemoved'
import { createPastedArticle, findSame } from '../pasteArticle'
import { parseText } from './parseText'
import { createStudy } from './study'
import i18n from '@/i18n'
import { readProgress, saveProgress } from '@/utils/db/articles'

/** What was left out of the texts that were pasted in this visit. It is only worth a look right after the paste. */
const notes = new Map<string, string>()
export const getPasteNote = (id: string) => notes.get(id)

/** An article from before that begins with its words now. Its place in the typing stays. */
export async function beginStudy(id: string) {
  const progress = await readProgress(id)
  if (progress && !progress.study) await saveProgress(touch({ ...progress, study: createStudy() }))
}

/**
 * Makes an article of what the user has pasted, or finds the one that has the same text already. Nothing for a text without
 * English and for one that is all code.
 */
export async function openPastedText(input: string): Promise<{ id: string; isOld: boolean } | undefined> {
  const { lines, removed, isCut, cutCount } = parseText(input)
  if (lines.length === 0) return undefined
  const same = await findSame(lines)
  if (same !== undefined && (await loadArticle(same))) {
    await beginStudy(same)
    return { id: same, isOld: true }
  }
  const id = createPastedArticle(toArticleName(lines), lines, createStudy())
  const list = [
    cutCount > 0 && i18n.t('study.choose.cutEnd', { total: cutCount.toLocaleString() }),
    describeRemoved(removed, i18n.t),
    isCut && i18n.t('article.notice.cut'),
  ].filter(Boolean)
  if (list.length > 0) notes.set(id, list.join(' '))
  return { id, isOld: false }
}
