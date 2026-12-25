import type { ParsedRow, RowDoubt, RowIssue } from './parseWordList'
import { findIssue } from './parseWordList'

/** A row on the page where the user looks through the words before they are saved. */
export type CheckRow = {
  key: number
  name: string
  trans: string
  usphone: string
  ukphone: string
  title: string
  issue?: RowIssue | RowDoubt
  /** The meaning is from the site. With a word, it is the meaning of that other form: "study" for "studies". */
  filled?: true | string
  /** Left out when the dictionary is saved. */
  isRemoved?: boolean
}

export function toCheckRows(rows: ParsedRow[]): CheckRow[] {
  return rows.map(({ name, trans, phone, title, isInTable, doubt }, key) => {
    const issue = findIssue(name) ?? doubt
    // A remark between the words has nothing to practice. In a row of a table, a word is missing.
    const isRemoved = (issue === 'noWord' && !isInTable) || undefined
    return { key, name, trans, usphone: phone, ukphone: phone, title, issue, isRemoved }
  })
}
