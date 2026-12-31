import type { CleanText } from '../cleanText'
import { cleanText } from '../cleanText'
import { parseDraft, toDraft } from '../draft'
import type { TextLine } from './analyse'

const CODE_SIGNS = /^\s*(\$ |\/\/|#!|#\[|\/\*|--> |\|\s|\d+\s*\||error(\[|:)|warning: |= (note|help):|[}\])]+[;,)]*\s*($|\/\/))/
const CODE_START = /^\s*(let|const|var|fn|def|use|pub|struct|impl|import|return|println!|console\.|async|await)\b.*[(){}=;:]/
const CODE_CALL = /^\s*[\w.:]+!?\([^)]*\);?\s*(\/\/.*)?$/

/** A row that is to be looked at, and not to be read as English. */
const isCodeRow = (row: string) =>
  CODE_SIGNS.test(row) ||
  CODE_START.test(row) ||
  CODE_CALL.test(row) ||
  (/[;{]\s*$/.test(row) && /[(=){}]|::|->/.test(row)) ||
  (/^(\s{2,}|\t)\S/.test(row) && /[{}=;|^]|\(\)|::|->/.test(row))

const FENCE = /^\s*(?:```|~~~)/
/** What comes after an article on a page: other articles, comments, a form to sign up. */
const FOOTER =
  /^\s*(donate now|support our work|categories|related (posts|articles|stories)|recommended( for you| reading)?|read (next|more)|more from .{1,40}|recent .{1,40} stories|top .{1,20} stories|most (read|popular)|start the conversation|leave a (reply|comment)|\d* ?comments?|join the (conversation|discussion)|share this( article| post| story)?|sign up for .{1,60}|subscribe( now| to .{1,60})?|about the authors?)\s*:?\s*$/i

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length

/** Leaves out the end of the page, but never anything from the first half of the text. */
function cutFooter(rows: string[]): { rows: string[]; cutCount: number } {
  const total = rows.reduce((sum, row) => sum + row.length, 0)
  let before = 0
  const end = rows.findIndex((row) => {
    before += row.length
    return before > total / 2 && FOOTER.test(row)
  })
  if (end < 0) return { rows, cutCount: 0 }
  return { rows: rows.slice(0, end), cutCount: countWords(rows.slice(end).join(' ')) }
}

/** Puts an empty row around a heading, which would otherwise become the beginning of the first sentence. */
function splitHeadings(rows: string[]): string[] {
  return rows.flatMap((row, index) => {
    const next = rows[index + 1] ?? ''
    const isAfterEnd = index === 0 || /(^|[.!?:"'”’)])\s*$/.test(rows[index - 1])
    const isHeading =
      isAfterEnd &&
      /^["“]?[A-Z]/.test(row) &&
      !/[.,;:!?]["”]?\s*$/.test(row) &&
      countWords(row) <= 10 &&
      /^["“‘]?[A-Z]/.test(next) &&
      next.length > row.length * 1.5
    return isHeading ? [...(index > 0 ? [''] : []), row, ''] : [row]
  })
}

/** A long sentence is divided at a dash, and the dash is gone then. It belongs to the end of the first half. */
function restoreDashes(lines: TextLine[], source: string): TextLine[] {
  const plain = source.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  const flat = plain.replace(/\s*[—–―⸺]+\s*/g, ' - ').replace(/\s+/g, ' ')
  return lines.map((line, index) => {
    const next: TextLine | undefined = lines[index + 1]
    if (next?.paragraph !== line.paragraph || /[.!?,;:]$/.test(line.text)) return line
    return flat.includes(`${line.text.slice(-16)} - ${next.text.slice(0, 8)}`) ? { ...line, text: `${line.text} -` } : line
  })
}

/** Each row keeps its spaces for the eyes. Its text has only what a keyboard can type. */
function toCodeLines(rows: string[], paragraph: number): TextLine[] {
  const lines: TextLine[] = []
  let waiting = ''
  rows.forEach((row) => {
    const code = row.replace(/\t/g, '  ').trimEnd()
    const text = code
      .replace(/[^\x20-\x7e]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const last: TextLine | undefined = lines[lines.length - 1]
    // Nothing to type. It belongs to the row before.
    if (text) lines.push({ text, paragraph, code: waiting + code })
    else if (last) last.code += `\n${code}`
    if (text) waiting = ''
    else if (!last && code) waiting += `${code}\n`
  })
  const last: TextLine | undefined = lines[lines.length - 1]
  if (last) last.code = last.code?.trimEnd()
  return lines
}

export type ParsedText = {
  /** Empty when the text has no English, or is nothing but code. */
  lines: TextLine[]
  removed: CleanText['removed']
  isCut: boolean
  /** Words at the end that do not belong to the article. */
  cutCount: number
}

/** Makes an article of what the user has pasted. Code between the paragraphs stays as it is. */
export function parseText(input: string): ParsedText {
  const { rows, cutCount } = cutFooter(input.replace(/\r\n?/g, '\n').split('\n'))
  const blocks: { isCode: boolean; rows: string[] }[] = []
  let isFenced = false
  rows.forEach((row) => {
    if (FENCE.test(row)) {
      isFenced = !isFenced
      return
    }
    const last = blocks[blocks.length - 1]
    // An empty row belongs to what is before it, so that it does not divide a program.
    const isCode = isFenced || (row.trim() ? isCodeRow(row) : !!last?.isCode)
    if (last?.isCode === isCode) last.rows.push(row)
    else blocks.push({ isCode, rows: [row] })
  })

  const lines: TextLine[] = []
  const removed: CleanText['removed'] = {}
  let paragraph = -1
  let isCut = false
  blocks.forEach((block) => {
    if (block.isCode) {
      lines.push(...toCodeLines(block.rows, ++paragraph))
      return
    }
    const cleaned = cleanText(splitHeadings(block.rows).join('\n'))
    isCut ||= cleaned.isCut
    Object.entries(cleaned.removed).forEach(([kind, count]) => {
      const name = kind as keyof typeof removed
      removed[name] = (removed[name] ?? 0) + (count ?? 0)
    })
    const parsed = restoreDashes(parseDraft(toDraft(cleaned.lines)).lines, block.rows.join('\n'))
    parsed.forEach((line, index) => {
      if (line.paragraph !== parsed[index - 1]?.paragraph) paragraph += 1
      lines.push({ ...line, paragraph })
    })
  })
  const hasText = lines.some(({ code }) => code === undefined)
  return { lines: hasText ? lines : [], removed, isCut, cutCount }
}
