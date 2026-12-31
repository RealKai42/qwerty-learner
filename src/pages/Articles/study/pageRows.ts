import { findClutter, toDraft } from '../draft'
import type { TextLine } from './analyse'

/* What a web page has around its text: menus, the name of the author, the time that the reading takes. */

/** A longer row is a sentence. */
const MAX_WORDS = 12
const BYLINE = /^(?:(?:written|words|story|text|photos?|photographs?|edited|reviewed|illustrations?)\s+)?by\s+(?=\S)/i
const IN_BYLINE = /^(?:["'(]*[A-Z].*|and|&|de|van|von|der|of|for|the)$/
const READING_TIME = /\b\d+\s*-?\s*min(?:ute)?s?\s+read\b/i
const DATE =
  /^(?:(?:published|updated|posted|last (?:updated|modified|edited))\b.{0,40}\d{4}\b|(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*,? )?(?:[A-Z][a-z]+ \d{1,2}, |\d{1,2} [A-Z][a-z]+ )\d{4}\b)/i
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

/** Buttons and notes with as many words as a title. */
const ACTION =
  /^(?:skip to|sign (?:up|in)|log in|subscribe (?:to|for|now)|support (?:us|our|independent)|listen to this|share (?:this|on)|follow us|open in|download (?:the|our)|get (?:the|our) (?:app|newsletter)|already a|this (?:article|story|post) (?:is|was)|we use cookies)\b/i
/** A title and the line under it have so many words, and the names in a menu do not. */
const MIN_TITLE_WORDS = 5
/** A shorter one is known by its place: right over the text, or over the name of the author. */
const MIN_SHORT_TITLE_WORDS = 4
/** The first menu is at the top of a page. */
const MAX_TOP = 2

/** The numbers of the sentences that look like the menus and buttons of a page. */
export function findMenuLines(lines: TextLine[]): number[] {
  const draft = toDraft(lines).split('\n')
  let line = -1
  const lineByRow = draft.map((row) => (row ? ++line : -1))
  const found = Array.from(findClutter(draft.join('\n')))
    .map((row) => lineByRow[row])
    .filter((line) => line >= 0 && lines[line].code === undefined)
    .sort((a, b) => a - b)

  // The title and what is under it are short rows too, between the first menu and the text.
  const end = found.findIndex((line, at) => found[at + 1] !== line + 1)
  if (end < 0 || found[0] > MAX_TOP || found[end] === lines.length - 1) return found
  const count = (line: number) => lines[line].text.split(/\s+/).length
  const rows = found.slice(0, end + 1).filter((line) => !isPageRow(lines[line].text) && !ACTION.test(lines[line].text))
  const titles = rows.filter((line) => count(line) >= MIN_TITLE_WORDS)
  if (titles.length > 0) return found.filter((line) => !titles.includes(line))
  const last = rows.filter((line) => count(line) > 1).pop()
  if (last === undefined) return found
  const isTitle = count(last) >= MIN_SHORT_TITLE_WORDS || (last < found[end] && isByline(lines[last + 1].text))
  return isTitle ? found.filter((line) => line !== last) : found
}

/** The rows of the text itself, or all of them when there is nothing else. */
export function withoutPageRows<Line extends TextLine>(lines: Line[]): Line[] {
  const menu = new Set(findMenuLines(lines))
  const text = lines.filter((line, index) => line.code === undefined && !menu.has(index) && !isPageRow(line.text))
  return text.length > 0 ? text : lines
}
