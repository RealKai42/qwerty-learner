import { findClutter, toDraft } from '../draft'
import type { TextLine } from './analyse'

/* What a web page has around its text: menus, the name of the author, the time that the reading takes. */

/** A longer row is a sentence. */
const MAX_WORDS = 12
const BYLINE = /^(?:(?:written|words|story|text|photos?|photographs?|edited|reviewed|illustrations?)\s+)?by\s+(?=\S)/i
const IN_BYLINE = /^(?:["'(]*[A-Z].*|and|&|de|van|von|der|of|for|the)$/
const READING_TIME = /\b\d+\s*-?\s*min(?:ute)?s?\s+read\b/i
const DATE = /^(?:(?:published|updated|posted|last (?:updated|modified|edited))\b.{0,40}\d{4}\b|[A-Z][a-z]+ \d{1,2}, \d{4}\b)/i
const CREDIT = /^(?:credits?|(?:photo(?:graph)?|image|picture|illustration)s?(?: (?:credits?|by|courtesy(?: of)?))?)\s*:/i

const isByline = (text: string) =>
  BYLINE.test(text) &&
  text
    .replace(BYLINE, '')
    .split(/\s+/)
    .every((word) => IN_BYLINE.test(word))

/** Whether a row only says who made the text, when, or how long the reading takes. It has no word to learn. */
export const isPageRow = (text: string) =>
  text.split(/\s+/).length <= MAX_WORDS && (isByline(text) || READING_TIME.test(text) || DATE.test(text) || CREDIT.test(text))

/** With fewer words, the last row of a menu is hardly a title, unless the name of the author is below it. */
const MIN_TITLE_WORDS = 4

/** The numbers of the sentences that look like the menus and buttons of a page. */
export function findMenuLines(lines: TextLine[]): number[] {
  const rows = toDraft(lines).split('\n')
  let line = -1
  const lineByRow = rows.map((row) => (row ? ++line : -1))
  const found = Array.from(findClutter(rows.join('\n')))
    .map((row) => lineByRow[row])
    .filter((line) => line >= 0 && lines[line].code === undefined)
    .sort((a, b) => a - b)

  // The title is a short row too, right between the first menu and the text.
  const firstEnd = found.findIndex((line, at) => found[at + 1] !== line + 1)
  let title = firstEnd
  while (title >= 0 && isPageRow(lines[found[title]].text)) title--
  if (title < 0 || found[firstEnd] === lines.length - 1) return found
  const isTitle = title < firstEnd || lines[found[title]].text.split(/\s+/).length >= MIN_TITLE_WORDS
  return isTitle ? found.filter((_, at) => at !== title) : found
}

/** The rows of the text itself, or all of them when there is nothing else. */
export function withoutPageRows<Line extends TextLine>(lines: Line[]): Line[] {
  const menu = new Set(findMenuLines(lines))
  const text = lines.filter((line, index) => line.code === undefined && !menu.has(index) && !isPageRow(line.text))
  return text.length > 0 ? text : lines
}
