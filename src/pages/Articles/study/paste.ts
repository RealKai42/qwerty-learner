import { isTypedBefore, loadArticle, toArticleName, touch } from '../article'
import type { ArticleLocationState } from '../articleState'
import { describeRemoved } from '../describeRemoved'
import { createPastedArticle, findSame } from '../pasteArticle'
import type { TextLine } from './analyse'
import { withoutPageRows } from './pageRows'
import { parseText } from './parseText'
import { createStudy } from './study'
import i18n from '@/i18n'
import { readProgress, saveProgress } from '@/utils/db/articles'

/** The field for the name takes no more. */
export const MAX_NAME_LENGTH = 60

/** What was left out of the texts that were pasted in this visit. It is only worth a look right after the paste. */
const notes = new Map<string, string>()
export const getPasteNote = (id: string) => notes.get(id)

/** The title, or the start of the text itself, for an article that has no name. */
export function guessName(lines: TextLine[]): string {
  const rows = withoutPageRows(lines)
  const [{ text, code }] = rows
  const isTitle =
    code === undefined &&
    text.length <= MAX_NAME_LENGTH &&
    !/[.,;:]["')]*$/.test(text) &&
    (rows[1]?.paragraph !== rows[0].paragraph || /^["'(]*[A-Z]/.test(rows[1].text))
  return isTitle ? text : toArticleName(rows)
}

export type Opened = { id: string; isOld: boolean; way?: ArticleLocationState['way'] }

/**
 * Makes an article of what the user has pasted, or finds the one that has the same text already. Nothing for a text without
 * English and for one that is all code.
 */
export async function openPastedText(input: string): Promise<Opened | undefined> {
  const { lines, removed, isCut, cutCount } = parseText(input)
  if (lines.length === 0) return undefined
  const same = await findSame(lines)
  if (same !== undefined && (await loadArticle(same))) {
    // One that is read or typed already goes on where it was.
    const progress = (await readProgress(same)) ?? undefined
    const isBegun = !!progress && (isTypedBefore(progress) || (!!progress.study && progress.study.step !== 'new'))
    if (progress && !isBegun && !progress.study) await saveProgress(touch({ ...progress, study: createStudy() }))
    return { id: same, isOld: true, ...(!isBegun && { way: 'pick' }) }
  }
  const id = createPastedArticle(guessName(lines), lines, createStudy())
  const list = [
    cutCount > 0 && i18n.t('study.choose.cutEnd', { total: cutCount.toLocaleString() }),
    describeRemoved(removed, i18n.t),
    isCut && i18n.t('article.notice.cut'),
  ].filter(Boolean)
  if (list.length > 0) notes.set(id, list.join(' '))
  return { id, isOld: false }
}
