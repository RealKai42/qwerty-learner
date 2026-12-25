import type { ParsedRow, RowIssue } from './parseWordList'
import { findIssue } from './parseWordList'
import { lookUpWord } from '@/utils/wordLibrary'

/** A row on the page where the user looks through the words before they are saved. */
export type CheckRow = {
  key: number
  name: string
  trans: string
  usphone: string
  ukphone: string
  title: string
  issue?: RowIssue
  /** The meaning is from the site. With a word, it is the meaning of that other form: "study" for "studies". */
  filled?: true | string
  /** Left out when the dictionary is saved. */
  isRemoved?: boolean
}

export function toCheckRows(rows: ParsedRow[]): CheckRow[] {
  return rows.map(({ name, trans, phone, title }, key) => {
    const issue = findIssue(name)
    // A line without a word has nothing to practice.
    return { key, name, trans, usphone: phone, ukphone: phone, title, issue, isRemoved: issue === 'noWord' || undefined }
  })
}

export type Filling = Pick<CheckRow, 'key' | 'name'> & Partial<Pick<CheckRow, 'trans' | 'usphone' | 'ukphone' | 'filled'>>

/** What the site knows about a row: the meaning when the user gave none, and the phonetics of the very same word. */
export async function findFilling(row: Pick<CheckRow, 'key' | 'name' | 'trans' | 'usphone'>): Promise<Filling | undefined> {
  if (findIssue(row.name) || (row.trans && row.usphone)) return undefined
  const found = await lookUpWord(row.name)
  if (!found) return undefined
  const filling: Filling = { key: row.key, name: row.name }
  if (!row.trans && found.word.trans.length > 0) {
    filling.trans = found.word.trans.join('；')
    filling.filled = found.from ?? true
  }
  // "studies" is not said like "study".
  if (!row.usphone && !found.from) {
    filling.usphone = found.word.usphone
    filling.ukphone = found.word.ukphone
  }
  return filling.trans !== undefined || filling.usphone ? filling : undefined
}

/** Puts in what was found, unless the user has changed the row in the meantime. */
export function applyFillings(rows: CheckRow[], fillings: Filling[]): CheckRow[] {
  const byKey = new Map(fillings.map((filling) => [filling.key, filling]))
  return rows.map((row) => {
    const filling = byKey.get(row.key)
    if (!filling || filling.name !== row.name) return row
    const { trans, filled, usphone, ukphone } = filling
    return {
      ...row,
      ...(trans !== undefined && !row.trans ? { trans, filled } : {}),
      ...(usphone && !row.usphone ? { usphone, ukphone: ukphone ?? '' } : {}),
    }
  })
}

export type ChapterPlan = { chapters: number[] | undefined; chapterNames: Record<number, string> | undefined }

/** The chapter of each word when the groups of the user become the chapters. A group without words gets none. */
export function planChapters(titles: string[]): ChapterPlan {
  const chapterNames: Record<number, string> = {}
  let chapter = -1
  let last: string | undefined
  const chapters = titles.map((title) => {
    if (title !== last) {
      chapter += 1
      last = title
      if (title) chapterNames[chapter] = title
    }
    return chapter
  })
  return { chapters, chapterNames }
}
