import { findClutter, toDraft } from '../draft'
import type { TextLine } from './analyse'

/* What a web page has around its text: menus, the name of the author, the time that the reading takes. */

/** A longer row is a sentence. */
const MAX_WORDS = 12
const BYLINE = /^(?:(?:written|words|story|text|photos?|photographs?|edited|reviewed|illustrations?)\s+)?by\s+(?=\S)/i
const IN_BYLINE = /^(?:["'(]*[A-Z].*|and|&|de|van|von|der|of|for|the)$/
const READING_TIME = /\b\d+\s*-?\s*min(?:ute)?s?\s+read\b/i
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?'
const DATE = new RegExp(
  `(?:\\b(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?,? )?\\b(?:${MONTH} \\d{1,2}(?:st|nd|rd|th)?,? |\\d{1,2}(?:st|nd|rd|th)? ${MONTH},? )\\d{4}\\b`,
  'gi',
)
/** What can be beside a date: the hour, its zone, a sign. */
const BESIDE_DATE =
  /^(?:(?:first|last|published|updated|posted|modified|edited|on|at|and|[ap]\.?m\.?|gmt|utc|bst|[ecmp][sde]?t):?|\d{1,2}(?:[:.]\d{2})?(?:[ap]m)?,?|[^a-z0-9]+)$/i
const CREDIT = /^(?:credits?|(?:photo(?:graph)?|image|picture|illustration)s?(?: (?:credits?|by|courtesy(?: of)?))?)\s*:\s*(?=\S)/i
const IN_CREDIT = /^(?:via|by|courtesy|handout|photo|file|supplied|[^a-z0-9]+)$/
/** "Jane Doe, 5 min read" */
const MAX_NAME_WORDS = 3

const isAll = (text: string, ...patterns: RegExp[]) => text.split(/\s+/).every((word) => patterns.some((pattern) => pattern.test(word)))
const isByline = (text: string) => BYLINE.test(text) && isAll(text.replace(BYLINE, ''), IN_BYLINE)
const isCredit = (text: string) => CREDIT.test(text) && isAll(text.replace(CREDIT, ''), IN_BYLINE, IN_CREDIT)

function isDateRow(text: string): boolean {
  const withoutTime = text.replace(READING_TIME, ' ')
  const words = withoutTime
    .replace(DATE, ' ')
    .split(/\s+/)
    .filter((word) => word && !BESIDE_DATE.test(word))
  const rest = words.join(' ')
  const hasTime = withoutTime !== text
  if (!hasTime && withoutTime.search(DATE) < 0) return false
  return words.length === 0 || isByline(rest) || (hasTime && words.length <= MAX_NAME_WORDS && words.every((word) => /^[A-Z]/.test(word)))
}

/** Whether a row only says who made the text, when, or how long the reading takes. It has no word to learn. */
export const isPageRow = (text: string) => text.split(/\s+/).length <= MAX_WORDS && (isByline(text) || isCredit(text) || isDateRow(text))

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
