import type { CleanLine, CleanText } from './cleanText'
import { UNTYPED, cleanEditedRow, cleanText, isChineseRow } from './cleanText'

/** One sentence in a row, and an empty row between two paragraphs. */
export function toDraft(lines: CleanLine[]): string {
  const rows: string[] = []
  lines.forEach(({ text, paragraph }, index) => {
    if (index > 0 && lines[index - 1].paragraph !== paragraph) rows.push('')
    rows.push(text)
  })
  return rows.join('\n')
}

export type DraftRow = {
  /** Chinese is not typed, so the practice goes without it. */
  kind: 'sentence' | 'chinese' | 'empty'
  /** The number of the sentence, from 1. */
  number?: number
}

export type Draft = { rows: DraftRow[]; lines: CleanLine[] }

/** The rows stay the same most of the time, and a book has thousands. */
const cleanedRows = new Map<string, string[]>()
function readRow(row: string, isTypedByHand: boolean): string[] {
  const key = isTypedByHand ? `\n${row}` : row
  const saved = cleanedRows.get(key)
  if (saved) return saved
  if (cleanedRows.size > 20_000) cleanedRows.clear()
  const texts = cleanEditedRow(row, isTypedByHand)
  cleanedRows.set(key, texts)
  return texts
}

/** Takes the text as the user sees it: a row is a sentence, or some of them in a text that was typed by hand. */
export function parseDraft(text: string, isTypedByHand = false): Draft {
  const lines: CleanLine[] = []
  let paragraph = 0
  let isNewParagraph = false
  const rows = text.split('\n').map((row): DraftRow => {
    if (!row.trim()) {
      isNewParagraph = true
      return { kind: 'empty' }
    }
    if (isChineseRow(row)) return { kind: 'chinese' }
    const texts = readRow(row, isTypedByHand)
    if (texts.length === 0) return { kind: 'empty' }
    if (isNewParagraph && lines.length > 0) paragraph++
    isNewParagraph = false
    const number = lines.length + 1
    lines.push(...texts.map((text) => ({ text, paragraph })))
    return { kind: 'sentence', number }
  })
  return { rows, lines }
}

const countWords = (text: string) => text.split(/\s+/).filter((word) => /[a-z0-9]/i.test(word)).length
const isEnd = (text: string) => /[.!?]["')\]]*$/.test(text)

/** The part that is pasted into a text, as it fits between the words around the caret. Empty when it has nothing to type. */
export function fitPasted(pasted: string, before: string, after: string): { text: string; removed: CleanText['removed'] } {
  const input = pasted.replace(/\r\n?/g, '\n')
  const isInRow = before.trim() !== '' || after.trim() !== ''
  const startsWithSpace = /^[ \t]/.test(input) && !/\s$/.test(before)
  const endsWithSpace = /[ \t]$/.test(input) && !/^\s/.test(after)
  const withSpaces = (text: string) => `${startsWithSpace ? ' ' : ''}${text}${endsWithSpace ? ' ' : ''}`
  const { lines, removed } = cleanText(input)
  const text = toDraft(lines)
  // A number or a comma is no text, but the user wants it there.
  if (!text) return { text: input.replace(UNTYPED, '').trim() && !input.split('\n').some(isChineseRow) ? input : '', removed: {} }
  if (!isInRow) return { text, removed }
  // Some words, with the signs around them.
  if (!input.trim().includes('\n') && !text.includes('\n') && /^[\x20-\x7e]*$/.test(input) && !/https?:|www\.|\[\d/.test(input))
    return { text: withSpaces(input.trim().replace(/\s+/g, ' ')), removed: {} }
  const isSentence = text.includes('\n') || /^["'(]*[A-Z].*[.!?]["')]*$/.test(text)
  const isOnNewRow = isSentence && isEnd(before.trim())
  const isRowAfter = after.trim() !== '' && isSentence && isEnd(text)
  return { text: `${isOnNewRow ? '\n' : startsWithSpace ? ' ' : ''}${text}${isRowAfter ? '\n' : endsWithSpace ? ' ' : ''}`, removed }
}

/** Fewer short rows in a sequence can be a heading with the name of the author. */
const MIN_CLUTTER = 4
/** The sentences of a poem or a talk are short too. */
const MIN_USUAL_LENGTH = 10

/**
 * The rows that look like the menus and buttons of a page: many short ones without a full stop in a sequence, in a text
 * that has long sentences elsewhere. It is a guess, so the user decides.
 */
export function findClutter(text: string): Set<number> {
  const rows = text.split('\n').flatMap((row, index) => (row.trim() ? { index, row, words: countWords(row) } : []))
  // "Papers (What is Papers?)" is a button with its help.
  const isHelp = (row: string) => /\w \([^()]*\)$/.test(row)
  const isText = rows.map(({ row, words }) => words >= 11 || (isEnd(row) && words >= 4 && !isHelp(row)))
  const lengths = rows.flatMap(({ words }, at) => (isText[at] ? words : [])).sort((a, b) => a - b)
  const clutter = new Set<number>()
  if (lengths.length < 3 || lengths[Math.floor(lengths.length / 2)] < MIN_USUAL_LENGTH) return clutter

  for (let start = 0; start < rows.length;) {
    if (isText[start]) {
      start++
      continue
    }
    let end = start
    // One sentence between two menus belongs to them.
    while (end < rows.length && (!isText[end] || (end - start >= MIN_CLUTTER && rows[end].words <= 12 && isMenuAfter(end)))) end++
    // The title of a paper is often there twice.
    if (new Set(rows.slice(start, end).map(({ row }) => row)).size >= MIN_CLUTTER)
      for (let at = start; at < end; at++) clutter.add(rows[at].index)
    start = end
  }
  return clutter

  function isMenuAfter(at: number) {
    const next = isText.slice(at + 1, at + 1 + MIN_CLUTTER)
    return next.length > 0 && next.every((value) => !value)
  }
}

export function removeRows(text: string, removed: ReadonlySet<number>): string {
  return text
    .split('\n')
    .filter((_, index) => !removed.has(index))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export type OriginalPart = { text: string; isRemoved: boolean }

const toKey = (text: string) =>
  text
    .replace(/ß/g, 'ss')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{Script=Latin}\d]/gu, '')

/** An emoji can be right behind a word. */
const TOKEN =
  /\s+|[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+|(?:\p{Extended_Pictographic}|[\p{Regional_Indicator}\p{Emoji_Modifier}\ufe0f\u200d])+|(?:(?!\p{Extended_Pictographic})[^\s\u3400-\u9fff\u3000-\u303f\uff00-\uffef\p{Regional_Indicator}\p{Emoji_Modifier}])+/gu
/** What stands for a sign in the cleaned text. */
const SIGNS: Record<string, string | undefined> = {
  '—': '-',
  '–': '-',
  '--': '-',
  '−': '-',
  '→': '->',
  '←': '<-',
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '±': '+/-',
  '÷': '/',
  '×': 'x',
}

/** How far to look for a word that is missing, for example because its order has changed. */
const LOOK_AHEAD = 400

/** The text as it was, in parts, with what is not in the cleaned one. */
export function compareWithOriginal(original: string, lines: { text: string }[]): OriginalPart[] {
  const keptText = lines.map(({ text }) => text).join(' ')
  let kept = ''
  /** Where each letter of `kept` is in the text. */
  const places: number[] = []
  for (let at = 0; at < keptText.length; at++) {
    const code = keptText.charCodeAt(at)
    const key =
      code > 127
        ? toKey(keptText[at])
        : (code >= 97 && code <= 122) || (code >= 48 && code <= 57)
          ? keptText[at]
          : code >= 65 && code <= 90
            ? keptText[at].toLowerCase()
            : ''
    for (let index = 0; index < key.length; index++) places.push(at)
    kept += key
  }
  /** Whether a sign is between the last word and the next one. */
  const hasSign = (sign: string) => keptText.slice(place > 0 ? places[place - 1] + 1 : 0, places[place] ?? keptText.length).includes(sign)
  const parts: OriginalPart[] = []
  const add = (text: string, isRemoved: boolean) => {
    const last = parts[parts.length - 1]
    if (last?.isRemoved === isRemoved) last.text += text
    else parts.push({ text, isRemoved })
  }
  let place = 0
  let missed = ''
  for (const token of original.match(TOKEN) ?? []) {
    if (!token.trim()) {
      const last = parts[parts.length - 1]
      if (last) last.text += token
      else add(token, false)
      continue
    }
    if (/[\u3400-\u9fff]/.test(token)) {
      add(token, true)
      continue
    }
    const key = toKey(token)
    if (!key) {
      const sign = SIGNS[token] ?? token
      add(token, /[“”‘’…，。！？、；：（）]/.test(token) ? false : !hasSign(sign))
      continue
    }
    if (kept.startsWith(key, place)) {
      place += key.length
      missed = ''
      add(token, false)
      continue
    }
    // Some of it can be left, as in "ideas.[3]".
    const word = toKey(token.replace(/\[[^\]]*\]?|https?:.*/g, ''))
    if (word && word !== key && kept.startsWith(word, place)) {
      const at = token.search(/\[|https?:/)
      place += word.length
      missed = ''
      if (at > 0) add(token.slice(0, at), false)
      add(token.slice(Math.max(0, at)), true)
      continue
    }
    missed += key
    const next = missed.length >= 12 ? kept.indexOf(missed, place) : -1
    if (next >= 0 && next - place < LOOK_AHEAD) {
      place = next + missed.length
      missed = ''
      add(token, false)
    } else add(token, true)
  }
  return parts
}
