import { attributeOf, scanXml } from './scanXml'
import type { UnzipFileInfo } from 'fflate'
import { unzipSync } from 'fflate'

/** From the first row and column to the last ones, all of them included. */
type Merge = { top: number; left: number; bottom: number; right: number }
/** `isLeftOut`: hidden beside others that are not, or missing in the file. */
export type Sheet = { name: string; rows: string[][]; merges: Merge[]; isLeftOut?: boolean }
export type ExcelProblem = 'oldExcel' | 'locked' | 'broken' | 'tooLarge' | 'unreadable'
export type ExcelFile = { sheets: Sheet[] } | { problem: ExcelProblem }

/** A small file can hold very much. 20,000 words with all their columns take about 15 MB. */
const MAX_UNZIPPED_BYTES = 100 * 1024 * 1024
/** Of what tells the names and the styles of the sheets. */
const MAX_PART_BYTES = 10 * 1024 * 1024
const MAX_ROWS = 100_000
const MAX_CELLS = 2_000_000
/** One long text can stand in many cells. */
const MAX_LETTERS = 40_000_000
/** Excel has no more. */
const LAST_ROW = 1_048_576
const MAX_COLUMNS = 100
const NEEDED = /^\/?xl\/(workbook\.xml|styles\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/i

class Problem extends Error {
  constructor(readonly problem: ExcelProblem) {
    super(problem)
  }
}

/** Whether a name is inside a file of the old kind, which spells the names of its parts with two bytes for each letter. */
function hasName(bytes: Uint8Array, name: string): boolean {
  const codes = Array.from(name, (letter) => letter.charCodeAt(0))
  for (let at = bytes.indexOf(codes[0]); at >= 0; at = bytes.indexOf(codes[0], at + 1)) {
    if (codes.every((code, i) => bytes[at + i * 2] === code && bytes[at + i * 2 + 1] === 0)) return true
  }
  return false
}

/** The parts of the file by their names in lower case, without the pictures and all else that is not read. */
function unzip(bytes: Uint8Array): Map<string, Uint8Array> {
  let size = 0
  const names: string[] = []
  const filter = ({ name, originalSize }: UnzipFileInfo) => {
    names.push(name.toLowerCase())
    if (!NEEDED.test(name)) return false
    size += originalSize
    if (size > MAX_UNZIPPED_BYTES) throw new Problem('tooLarge')
    return true
  }
  const files = Object.entries(unzipSync(bytes, { filter }))
  if (names.some((name) => name === 'xl/workbook.bin' || name === 'content.xml')) throw new Problem('oldExcel')
  if (!names.some((name) => /^\/?xl\/workbook\.xml$/.test(name))) {
    throw new Problem(names.some((name) => /^\/?xl[\\/]/.test(name)) ? 'broken' : 'unreadable')
  }
  return new Map(files.map(([name, content]) => [name.toLowerCase().replace(/^\//, ''), content]))
}

function parseXml(bytes: Uint8Array): Document {
  if (bytes.length > MAX_PART_BYTES) throw new Problem('tooLarge')
  // Some programs write signs that XML does not allow.
  // eslint-disable-next-line no-control-regex
  const text = new TextDecoder().decode(bytes).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  const document = new DOMParser().parseFromString(text, 'application/xml')
  if (document.getElementsByTagName('parsererror').length > 0) throw new Problem('broken')
  return document
}

/** Whatever prefix the program has given to the names. */
const all = (parent: Document | Element, name: string) => Array.from(parent.getElementsByTagNameNS('*', name))

/** "_x000D_" stands for a sign that XML can not hold. */
const decodeSigns = (text: string) => text.replace(/_x([0-9A-Fa-f]{4})_/g, (_, code) => String.fromCharCode(parseInt(code, 16)))

/** The texts that the cells of all sheets share. A text can have parts in several colours. */
async function readTexts(xml: string): Promise<string[]> {
  const texts: string[] = []
  let text = ''
  // How a text is read aloud in Japanese is not part of it.
  let isReading = false
  await scanXml(xml, {
    open: (name) => {
      if (name === 'si') text = ''
      else if (name === 'rPh') isReading = true
      return name === 't' && !isReading
    },
    close: (name, part) => {
      if (name === 't') text += part
      else if (name === 'rPh') isReading = false
      else if (name === 'si') texts.push(decodeSigns(text))
    },
  })
  return texts
}

const isDateFormat = (id: number, code: string | undefined) =>
  code === undefined
    ? (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 45 && id <= 47) || (id >= 50 && id <= 58)
    : /[ymdhs]/i.test(code.replace(/"[^"]*"|\\.|\[[^\]]*\]|general/gi, ''))

/** Which styles of a cell show its number as a date. */
function readDateStyles(styles: Document): boolean[] {
  const codes = new Map(
    all(styles, 'numFmt').map((format) => [Number(format.getAttribute('numFmtId')), format.getAttribute('formatCode') ?? '']),
  )
  const formats = all(styles, 'cellXfs')[0]
  return formats
    ? Array.from(formats.children, (format) => {
        const id = Number(format.getAttribute('numFmtId') ?? 0)
        return isDateFormat(id, codes.get(id))
      })
    : []
}

/** The day that a number stands for. Excel counts from 1900, and takes that year for a leap year. */
const toDay = (days: number) => new Date(Date.UTC(1899, 11, 30) + Math.floor(days) * 86_400_000).toISOString().slice(0, 10)

/** "BC12" is column 54 and row 11, from 0. */
function toPlace(reference: string | undefined): { row: number; column: number } | undefined {
  const match = reference?.match(/^\$?([A-Z]{1,3})\$?(\d+)$/i)
  if (!match) return undefined
  const column = Array.from(match[1].toUpperCase()).reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0)
  return { row: Number(match[2]) - 1, column: column - 1 }
}

type Budget = { rows: number; cells: number; letters: number }

async function readSheet(xml: string, texts: string[], isDate: boolean[], budget: Budget): Promise<Pick<Sheet, 'rows' | 'merges'>> {
  // The rows by their numbers, so that a merge finds its cells.
  const rows: string[][] = []
  const merges: Merge[] = []
  let row = -1
  let cells: string[] = []
  let column = -1
  let cell: string | undefined
  let inline = ''
  let value = ''
  let hasFormula = false
  let isReading = false

  const toText = (attributes: string): string => {
    const type = attributeOf(attributes, 't')
    if (type === 'inlineStr') return decodeSigns(inline)
    // A formula that no program has worked out yet. The cell is not empty, so nobody may take it for that.
    if (value === '') return hasFormula && type !== 'str' ? '#CALC!' : ''
    if (type === 's') return texts[Number(value)] ?? ''
    // The word "true" becomes TRUE as soon as it is typed.
    if (type === 'b') return value === '1' ? 'true' : 'false'
    if (type === 'str') return decodeSigns(value)
    if (type === 'e' || type === 'd' || Number.isNaN(Number(value))) return value
    // 0.1 + 0.2 is shown as 0.3.
    const number = Number(Number(value).toPrecision(15))
    return isDate[Number(attributeOf(attributes, 's') ?? 0)] && number >= 1 && number < 2_958_466 ? toDay(number) : String(number)
  }

  await scanXml(xml, {
    open: (name, attributes) => {
      if (name === 'c') {
        cell = attributes
        column = toPlace(attributeOf(attributes, 'r'))?.column ?? column + 1
        inline = ''
        value = ''
        hasFormula = false
      } else if (name === 'row') {
        const number = Number(attributeOf(attributes, 'r'))
        row = number > 0 ? number - 1 : row + 1
        if (row >= LAST_ROW) throw new Problem('broken')
        cells = []
        column = -1
      } else if (name === 'rPh') isReading = true
      else if (name === 'f') hasFormula = true
      else if (name === 'mergeCell') {
        const [first, last] = (attributeOf(attributes, 'ref') ?? '').split(':').map(toPlace)
        if (first && last) merges.push({ top: first.row, left: first.column, bottom: last.row, right: last.column })
      }
      return cell !== undefined && (name === 'v' || (name === 't' && !isReading))
    },
    close: (name, text) => {
      if (name === 'v') value = text
      else if (name === 't') inline += text
      else if (name === 'rPh') isReading = false
      else if (name === 'c' && cell !== undefined) {
        const content = column < MAX_COLUMNS && (value || inline || hasFormula) ? toText(cell) : ''
        cell = undefined
        if (!content.trim()) return
        budget.cells--
        budget.letters -= content.length
        if (budget.cells < 0 || budget.letters < 0) throw new Problem('tooLarge')
        cells[column] = content
      } else if (name === 'row' && cells.length > 0) {
        budget.rows--
        if (budget.rows < 0) throw new Problem('tooLarge')
        rows[row] = Array.from(cells, (content) => content ?? '')
        cells = []
      }
    },
  })
  return { rows, merges }
}

async function readWorkbook(bytes: Uint8Array): Promise<Sheet[]> {
  const files = unzip(bytes)
  const read = (name: string) => {
    const content = files.get(name)
    return content && parseXml(content)
  }
  const workbook = read('xl/workbook.xml')
  if (!workbook) throw new Problem('broken')
  const strings = files.get('xl/sharedstrings.xml')
  const texts = strings ? await readTexts(new TextDecoder().decode(strings)) : []
  const styles = read('xl/styles.xml')
  const isDate = styles ? readDateStyles(styles) : []
  const relations = read('xl/_rels/workbook.xml.rels')
  const targets = new Map(
    (relations ? all(relations, 'Relationship') : []).map((relation) => [
      relation.getAttribute('Id'),
      (relation.getAttribute('Target') ?? '').replace(/^(\.?\/)?(xl\/)?/, 'xl/').toLowerCase(),
    ]),
  )
  const budget = { rows: MAX_ROWS, cells: MAX_CELLS, letters: MAX_LETTERS }
  const sheets: (Sheet & { isHidden: boolean })[] = []
  let isMissing = false
  for (const [index, sheet] of Array.from(all(workbook, 'sheet').entries())) {
    const name = (sheet.getAttribute('name') ?? '').trim()
    const isHidden = /hidden/i.test(sheet.getAttribute('state') ?? '')
    const relationId = Array.from(sheet.attributes).find((attribute) => /:id$/i.test(attribute.name))?.value
    const target = targets.get(relationId ?? '') ?? `xl/worksheets/sheet${index + 1}.xml`
    const content = files.get(target)
    if (content) sheets.push({ name, isHidden, ...(await readSheet(new TextDecoder().decode(content), texts, isDate, budget)) })
    // A sheet that is only a chart has no cells.
    else if (!/chartsheets|dialogsheets|macrosheets/.test(target)) {
      isMissing = true
      sheets.push({ name, isHidden, rows: [], merges: [], isLeftOut: true })
    }
  }
  const filled = sheets.filter(({ rows }) => rows.length > 0)
  if (filled.length === 0 && isMissing) throw new Problem('broken')
  const hasVisible = filled.some(({ isHidden }) => !isHidden)
  return sheets
    .filter(({ rows, isLeftOut }) => rows.length > 0 || isLeftOut)
    .map(({ isHidden, ...sheet }) => (isHidden && hasVisible ? { ...sheet, isLeftOut: true } : sheet))
}

/** Many sites offer an .xls file for download that is a page with a table. */
function readPage(html: string): Sheet[] {
  const document = new DOMParser().parseFromString(html, 'text/html')
  return Array.from(document.querySelectorAll('table'))
    .filter((table) => !table.querySelector('table'))
    .map((table) => {
      const rows = Array.from(table.rows, (): string[] => [])
      const merges: Merge[] = []
      Array.from(table.rows).forEach(({ cells }, top) => {
        let left = 0
        for (const { textContent, rowSpan, colSpan } of Array.from(cells)) {
          // A cell of a row above can reach down to here.
          while (merges.some((merge) => merge.top < top && merge.bottom >= top && merge.left <= left && merge.right >= left)) left++
          if (left >= MAX_COLUMNS) break
          rows[top][left] = (textContent ?? '').trim()
          if (rowSpan > 1 || colSpan > 1) merges.push({ top, left, bottom: top + Math.max(rowSpan, 1) - 1, right: left + colSpan - 1 })
          left += colSpan
        }
      })
      return { name: '', rows: rows.map((cells) => Array.from(cells, (text) => text ?? '')), merges }
    })
    .filter(({ rows }) => rows.some((cells) => cells.some(Boolean)))
}

/** The tables of an .xlsx file, or of a page that is called .xls. */
export async function readExcel(bytes: Uint8Array, html?: string): Promise<ExcelFile> {
  try {
    if (html !== undefined) {
      const sheets = readPage(html)
      return sheets.length > 0 ? { sheets } : { problem: 'oldExcel' }
    }
    if (bytes[0] === 0xd0) {
      // With a password, also an .xlsx file is one of the old kind on the outside.
      if (hasName(bytes, 'EncryptedPackage')) return { problem: 'locked' }
      return { problem: hasName(bytes, 'Workbook') || hasName(bytes, 'Book') ? 'oldExcel' : 'unreadable' }
    }
    return { sheets: await readWorkbook(bytes) }
  } catch (error) {
    return { problem: error instanceof Problem ? error.problem : 'broken' }
  }
}
