/** A row of what the user has pasted or uploaded, before the user has looked at it. */
export type ParsedRow = {
  name: string
  trans: string
  phone: string
  /** The heading that the row stands under: "Unit 1". */
  title: string
  /** The line as the user wrote it. */
  line: string
  /** It has cells, so it is a row of a table and no remark between the words. */
  isInTable?: boolean
  /** What was guessed about it, which the user should look at. */
  doubt?: RowDoubt
}
/** `oneCell`: the word and the meaning stood in the cell of the word. `ditto`: the meaning is a mark for "as above". */
export type RowDoubt = 'oneCell' | 'ditto'

export type ParsedList = {
  rows: ParsedRow[]
  /** How many rows repeated a word that was already there. */
  merged: number
  titles: string[]
  separator: string
}

export const HAN = /[\u3400-\u9fff]/
/** What Excel shows for a formula that failed. "-able" becomes #NAME? as soon as it is typed. */
const EXCEL_ERROR = /^#(NAME\?|VALUE!|REF!|N\/A|DIV\/0!|NUM!|NULL!|SPILL!|CALC!|FIELD!|BLOCKED!|CONNECT!|BUSY!|UNKNOWN!|GETTING_DATA)$/i
export const isExcelError = (cell: string) => EXCEL_ERROR.test(cell.trim())
export const HEAD =
  /^(?!#(?:NAME\?|N\/A|[A-Z/0]+!|GETTING_DATA)$)(#+\s*.+|(unit|day|lesson|chapter|list|module|week|part)\s*[-_]?\s*\d+\s*[^|\t]{0,30}|第\s*[\d一二三四五六七八九十百]+\s*[章单课天周].{0,30})$/i
const POS =
  /(?:^|\s)(?:(?:n|v|vt|vi|adj|adv|prep|conj|pron|int|phr|num|art|aux|det|abbr)(?:\.|(?=\s*[\u3400-\u9fff（(]))|(?:a|ad|interj|pl)\.(?=\s*[\u3400-\u9fff]))/i
const POS_NAME = '(?:n|vt?|vi|vbl|a|ad|adj|adv|prep|conj|pron|int|interj|phr|num|art|aux|det|abbr|pl|modal v|link v|phr v)'
/** "v. 放弃", "vt. & vi. 放弃", "[n.] 能力", or "v." alone. The dot has to be there: "art" and "ad" are also words. */
export const POS_LINE = new RegExp(
  `^[[(（【]?${POS_NAME}\\.(?:\\s*[&/,，、]?\\s*${POS_NAME}\\.)*[\\])）】]?(?=$|[\\s\\u3400-\\u9fff&/,，;；:：[(（【<《…~])`,
  'i',
)
/** "v 放弃": these are no words, and a meaning in Chinese follows. */
const BARE_POS_LINE = /^(?:n|v|vt|vi|adj|adv|prep|conj|pron)\s*[\u3400-\u9fff（(]/i
/** What an AI says before and after the words: "好的，整理好了：" or "Here is your list." In "glass,look for sth." the comma parts cells. */
const isRemark = (line: string) =>
  !/[\t|]/.test(line) &&
  (/[:：!！。~～?？]$/.test(line) || (/^\S+ \S+ \S.*\.$/.test(line) && !/[,，]\S/.test(line)) || !/[A-Za-z,，]/.test(line))
const WORD_HEAD = /^(word|words|name|term|english|英文|英语|单词|词汇|词组)$/i
const PHONETIC_HEAD = /^(phonetic|phonetics|音标|英音|美音)$/i
const NUMBER_HEAD = /^(序号|no\.?|#)$/i
const MEANING_HEAD = /^(meaning|translation|trans|definition|chinese|pos|part of speech|词性|中文|释义|意思|翻译|解释)$/i
const isHeadCell = (cell: string) => [WORD_HEAD, PHONETIC_HEAD, NUMBER_HEAD, MEANING_HEAD].some((head) => head.test(cell))
const PHONETIC = /[/[]([^/[\]]*[ˈˌəɪʊɛæɑɔʌθðʃʒŋɜɒɐː:'][^/[\]]*)[/\]]/
const PHONETIC_LETTER = /[ˈˌəɪʊɛæɑɔʌθðʃʒŋ]/

/** Full-width letters and curly apostrophes as the keyboard types them. */
const toHalfWidth = (text: string) =>
  text
    .replace(/[\uff01-\uff5e]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\u3000\u00a0]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
/**
 * The word as the keyboard types it: one kind of hyphen, and é as one letter. Word processors put in others, which
 * look the same.
 */
export const normalizeName = (name: string) =>
  name
    .normalize('NFC')
    .replace(/\u00ad/g, '')
    .replace(/([A-Za-z])[\u2010-\u2015\u2212](?=[A-Za-z])/g, '$1-')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Excel puts quotes around a cell with several lines. The lines become one, so that they stay in their cell. Two marks
 * for "as above" have whole rows between them: a cell can not have a tab in it.
 */
const joinCellLines = (text: string) =>
  text.replace(/(^|[\t,])"((?:[^"\t]|""){1,2000})"(?=[\t,\r\n]|$)/gm, (cell, before: string, inner: string, offset: number) => {
    if (!/[\r\n]/.test(inner) || /^ *[\r\n][^]*,$/.test(inner)) return cell
    const joined = inner.trim().replace(/\s*[\r\n]+\s*/g, '；')
    const end = offset + cell.length
    // Between tabs the quotes are no part of the text.
    return before === '\t' || text[end] === '\t' ? before + joined.replace(/""/g, '"') : `${before}"${joined}"`
  })

const clean = (text: string) => text.replace(/[\u00a0\u3000\u200b\ufeff]/g, ' ').trim()

/** The cells of a line of a CSV file, which may have quotes around them. */
function csvCells(line: string, separator: string): string[] {
  const cells: string[] = []
  let cell = ''
  let isQuoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (isQuoted) {
      if (c === '"' && line[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') isQuoted = false
      else cell += c
    } else if (c === '"' && cell === '') isQuoted = true
    else if (c === separator) {
      cells.push(cell)
      cell = ''
    } else cell += c
  }
  cells.push(cell)
  return cells.map(clean)
}

const toCells = (line: string, separator: string) => (separator === ',' ? csvCells(line, separator) : line.split(separator).map(clean))
/** The names of the columns. "English,英语" and "word,单词" are words like any other: a head names more than the word. */
const isHeadRow = (cells: string[]) => {
  const names = cells.filter(Boolean)
  return names.every(isHeadCell) && names.some((cell) => WORD_HEAD.test(cell)) && names.some((cell) => !WORD_HEAD.test(cell))
}

/** The lines without the remarks at both ends, which count for much when there are only a few words. */
function withoutRemarks(lines: string[]): string[] {
  let start = 0
  let end = lines.length
  while (start < 2 && start < end && isRemark(lines[start])) start++
  while (lines.length - end < 2 && end > start && isRemark(lines[end - 1])) end--
  return start < end ? lines.slice(start, end) : lines
}

/** The character between the columns, when most lines have one. */
function findSeparator(allLines: string[]): string {
  const lines = withoutRemarks(allLines)
  // The head tells the separator, also when the words have no meaning in Chinese.
  if (lines.length > 1) {
    const separator = ['\t', '|', ',', '，'].find((separator) => isHeadRow(toCells(lines[0], separator)))
    if (separator && lines.filter((line) => line.includes(separator)).length >= lines.length * 0.8) return separator
  }
  if (lines.length === 0) return ''
  const most = lines.length * 0.8
  for (const separator of ['\t', '|']) {
    if (lines.filter((line) => line.includes(separator)).length >= most) return separator
  }
  // A comma is also inside meanings. It parts columns only when the part before the first one has no Chinese.
  const hasTab = lines.some((line) => line.includes('\t'))
  const isCsv =
    !hasTab &&
    lines.some((line) => HAN.test(line)) &&
    lines.filter((line) => csvCells(line, ',').length > 1 && /^[^\u3400-\u9fff]*,/.test(line)).length >= most
  if (isCsv) return ','
  for (const separator of [',', '，']) {
    const good = lines.filter((line) => {
      const at = line.indexOf(separator)
      return at > 0 && !HAN.test(line.slice(0, at)) && HAN.test(line.slice(at))
    })
    if (good.length >= most) return separator
  }
  return ''
}

/** "1. abandon", "2、ability" or "（3）able" in a cell. "3.5 inch" and "24/7" have no such number. */
export const withoutNumber = (cell: string) => cell.replace(/^(?:[(（]?\d{1,5}[.．、)）]|[①-⑳])\s*(?=[A-Za-z])/, '')

type Found = Pick<ParsedRow, 'name' | 'trans' | 'phone'>

/** /ten/ is said with letters that every word has. */
export const isPhonetic = (cell: string) =>
  !HAN.test(cell) && (PHONETIC.test(cell) || PHONETIC_LETTER.test(cell) || /^(\/[^/]+\/|\[[^\]]+\])$/.test(cell))
const isDitto = (meaning: string) => /^(["”“〃″]+|''|同上)$/.test(meaning)
const toPhone = (cell: string) => cell.replace(/^[/[]|[/\]]$/g, '')

/** "n." in a column of its own goes before the meaning. */
const joinMeanings = (cells: string[]) =>
  cells
    .filter((cell) => !isExcelError(cell))
    .map((cell, index, cells) =>
      /^[a-z]{1,4}\.?$/i.test(cell) && HAN.test(cells[index + 1] ?? '') ? cell.replace(/\.?$/, '. ') : `${cell}；`,
    )
    .join('')
    .replace(/；$/, '')

function fromCells(allCells: string[]): Found {
  const cells = allCells.filter((cell, index) => !(index === 0 && /^\d+[.、)]?$/.test(cell)))
  const withLetters = cells.findIndex((cell) => cell && !HAN.test(cell) && /[A-Za-z]/.test(cell) && !PHONETIC.test(cell))
  const nameAt = withLetters < 0 && /^\d+[/-]\d+$/.test(cells[0]) ? 0 : withLetters
  // Without a word, the number stays: "911, 报警电话" can only be told by the user.
  if (nameAt < 0) return { name: '', trans: allCells.join(' ').trim(), phone: '' }
  const rest = cells.filter((cell, index) => index !== nameAt && cell)
  const phone = rest.find(isPhonetic) ?? ''
  return {
    name: withoutNumber(toHalfWidth(cells[nameAt])),
    trans: joinMeanings(rest.filter((cell) => cell !== phone)),
    phone: toPhone(phone),
  }
}

/** Under a head, each cell is what the head says. */
function fromColumns(cells: string[], head: string[]): Found {
  const under = (kind: RegExp) => cells.filter((cell, index) => cell && kind.test(head[index]))
  return {
    name: withoutNumber(toHalfWidth(under(WORD_HEAD)[0] ?? '')),
    trans: joinMeanings(under(MEANING_HEAD)),
    phone: toPhone(under(PHONETIC_HEAD)[0] ?? ''),
  }
}

/** Under a head, with nothing beside the word: "cat 猫" or "cat n." can all stand in that cell. */
function fromWordCell(cells: string[], head: string[]): Found | undefined {
  const [only, ...others] = cells.filter(Boolean)
  const isWordCell = others.length === 0 && WORD_HEAD.test(head[cells.indexOf(only)] ?? '')
  return isWordCell && (HAN.test(only) || PHONETIC.test(only) || POS.test(only)) ? fromLine(only) : undefined
}

/** The line without the bullet or the number before it. */
const withoutMark = (line: string) =>
  clean(line)
    .replace(/^[-*•·]\s+/, '')
    .replace(/^\(?\d+[.、)]\s*/, '')

function fromLine(raw: string): Found {
  let line = withoutMark(raw)
  let phone = ''
  const phonetic = line.match(PHONETIC)
  if (phonetic) {
    phone = phonetic[1]
    line = line.replace(phonetic[0], ' ')
  }
  // word - 释义, word: 释义, word = 释义
  const marked = line.match(/^([A-Za-z][A-Za-z' .-]*?)\s*(?:\s[-–—]\s|[:：=]|\s[-–—]{1,2}(?=[\u3400-\u9fff]))\s*(.+)$/)
  if (marked && (HAN.test(marked[2]) || POS.test(marked[2]))) {
    return { name: toHalfWidth(marked[1]).trim(), trans: marked[2].trim(), phone }
  }
  const han = line.search(HAN)
  const posMatch = POS.exec(line)
  const pos = posMatch ? posMatch.index + (posMatch[0].length - posMatch[0].trimStart().length) : -1
  let at = pos > 0 && (han < 0 || pos < han) ? pos : han
  // "Permeate（per meat） 弥漫": the note in brackets belongs to the meaning.
  const bracket = line.search(/[（(]/)
  if (bracket > 0 && (at < 0 || bracket < at)) at = bracket
  if (at < 0) return { name: toHalfWidth(line).trim(), trans: '', phone }
  if (at === 0) {
    // The meaning comes first.
    const word = line.match(/[A-Za-z][A-Za-z' -]*$/)
    if (!word) return { name: '', trans: line, phone }
    return {
      name: word[0].trim(),
      trans: line
        .slice(0, word.index)
        .replace(/[\s:：,，-]+$/, '')
        .trim(),
      phone,
    }
  }
  return {
    name: toHalfWidth(line.slice(0, at))
      .replace(/[\s:：,;=–—-]+$/, '')
      .trim(),
    trans: line.slice(at).trim(),
    phone,
  }
}

/** "/əˈbændən/" or "英 [ə'bændən] 美 [ə'bændən]" on a line of its own. */
function toPhoneLine(line: string): string | undefined {
  const [first] = line.match(/\/[^/]+\/|\[[^\]]+\]/) ?? []
  if (!first || !isPhonetic(first)) return undefined
  const rest = line.replace(/\/[^/]+\/|\[[^\]]+\]/g, '').replace(/英式?|美式?|音标|发音|\b(?:uk|us|bre|name)\b|[\s:：;；,，.|]/gi, '')
  return rest ? undefined : toPhone(first)
}

type LineKind = 'word' | 'pos' | 'meaning' | 'phone' | 'other'

/** What a line says when a word and its meaning can stand on lines of their own. */
function getLineKind(line: string): LineKind {
  if (POS_LINE.test(line) || BARE_POS_LINE.test(line)) return 'pos'
  if (toPhoneLine(line) !== undefined) return 'phone'
  const { name, trans } = fromLine(line)
  if (name) return trans || HAN.test(name) ? 'other' : 'word'
  return trans && !/[:：!！?？]$/.test(line) ? 'meaning' : 'other'
}

/** Whether most words have their meaning on the line below, as in "abandon", "放弃", "ability", "能力". */
function isMeaningBelow(spoken: LineKind[]): boolean {
  const wordCount = spoken.filter((kind) => kind === 'word').length
  const withMeaning = spoken.filter((kind, i) => kind === 'word' && (spoken[i + 1] === 'meaning' || spoken[i + 1] === 'pos')).length
  return withMeaning > 0 && withMeaning >= wordCount / 2
}

/**
 * Reads words out of what users have: columns copied from Excel, a CSV file, the answer of an AI, or notes with a
 * word and its meaning on each line. A word that is repeated is kept once, with all of its meanings.
 */
export function parseWordList(text: string): ParsedList {
  const rows: ParsedRow[] = []
  const seen = new Map<string, number>()
  const titles: string[] = []
  let merged = 0
  let title = ''
  const lines = joinCellLines(text.replace(/^\ufeff/, ''))
    .split(/\r\n|\r|\n|\u2028/)
    .map((line) => line.replace(/[\u200b\ufeff]/g, ''))
    // What an AI wraps its answer in, and the rule below the head of a table in Markdown.
    .filter((line) => !/^\s*```/.test(line) && !(line.includes('---') && /^[\s|:-]+$/.test(line)))
    // A table in Markdown has a bar at both ends.
    .map((line) => (/^\s*\|.*\|\s*$/.test(line) ? line.trim().slice(1, -1) : line))
  const separator = findSeparator(lines.filter((line) => clean(line) && !HEAD.test(clean(line))))
  const isComma = separator === ',' || separator === '，'
  const isWithCells = (line: string) => !!separator && toCells(line, separator).length > 1
  // Without a head, a comma parts columns when there is one of phonetics, or an empty one. Else it belongs to the meaning.
  const table = lines.filter((line) => isWithCells(clean(line))).map((line) => toCells(clean(line), separator))
  const width = table[0]?.length ?? 0
  // The first row with cells can be the head of the table, also below what an AI says first. It repeats it above every group.
  const firstLine = lines.find((line) => isWithCells(clean(line)) && !isRemark(clean(line))) ?? ''
  const isHead = !!firstLine && isHeadRow(toCells(clean(firstLine), separator))
  const head = isHead ? clean(firstLine) : undefined
  const headCells = !isHead ? [] : separator === '\t' ? firstLine.split('\t').map(clean) : toCells(clean(firstLine), separator)
  /** The cells under a head that tabs part. Also the empty ones at both ends are cells. */
  const toRow = (line: string): string[] | undefined => {
    if (!isHead || separator !== '\t' || !line.includes('\t')) return undefined
    const cells = line.split('\t').map(clean)
    while (cells.length < headCells.length) cells.push('')
    while (cells.length > headCells.length && !cells[cells.length - 1]) cells.pop()
    return cells
  }
  const isTable =
    width > 2 &&
    table.filter((cells) => cells.length === width).length >= table.length * 0.8 &&
    table[0].some(
      (_, column) => column > 0 && table.filter((cells) => !cells[column] || isPhonetic(cells[column])).length >= table.length * 0.8,
    )

  const kinds = lines.map((line): LineKind => {
    const text = withoutMark(line)
    return !text || toRow(line) || isWithCells(clean(line)) || HEAD.test(clean(line)) ? 'other' : getLineKind(text)
  })
  const spoken = kinds.filter((kind, i) => clean(lines[i]) && kind !== 'phone')
  // "放弃", "abandon", "能力", "ability": the line below a word is about the next one.
  const isMeaningAbove = (spoken[0] === 'meaning' || spoken[0] === 'pos') && spoken[spoken.length - 1] === 'word'
  const hasMeaningBelow = isMeaningBelow(spoken)
  // The word that the next lines can belong to, with what it meant before and what they have said about it so far.
  let open: { row: ParsedRow; before: string; own: string } | undefined

  /** Adds a line to the word above it. Returns false when it is not about that word. */
  const addToWordAbove = (kind: LineKind, text: string): boolean => {
    if (!open || isMeaningAbove || (kind !== 'pos' && kind !== 'phone' && kind !== 'meaning')) return false
    const { row, before, own } = open
    if (kind === 'phone') {
      if (own) return false
      row.phone = row.phone || (toPhoneLine(text) ?? '')
      return true
    }
    // "v." on its own, with "放弃" below it.
    const isUnfinished = /\.[\])）】]?$/.test(own) && POS_LINE.test(own) && !HAN.test(own)
    if (own && !isUnfinished && !(kind === 'pos' && POS.test(own))) return false
    if (kind === 'meaning' && !isUnfinished && !hasMeaningBelow) return false
    open.own = !own ? text : isUnfinished ? `${own} ${text}` : `${own}；${text}`
    row.trans = !before ? open.own : before.split('；').includes(open.own) ? before : `${before}；${open.own}`
    return true
  }

  const headAt = isHead ? lines.indexOf(firstLine) : -1
  let lineIndex = -1
  for (const raw of lines) {
    lineIndex++
    const line = clean(raw)
    if (!line) continue
    const kind = kinds[lineIndex]
    if (addToWordAbove(kind, withoutMark(line))) continue
    open = undefined
    if (HEAD.test(line) && !(separator && line.includes(separator))) {
      title = line.replace(/^#+\s*/, '')
      titles.push(title)
      continue
    }
    let cells = toRow(raw)
    if (!cells && isWithCells(line)) {
      cells = toCells(line, separator)
      const isInTable = headCells.length > 0 ? cells.length === headCells.length : isTable && cells.length === width
      const afterFirst = line.slice(line.indexOf(separator) + 1).replace(/^[\s,，]+/, '')
      if (isComma && cells.length > 2 && !isInTable && !/^"/.test(afterFirst.trim()) && !cells.slice(1).some(isPhonetic)) {
        cells = [clean(line.slice(0, line.indexOf(separator))), clean(afterFirst)]
      }
    }
    if (line === head) continue
    // "Sure, here is the list:" above the table. The user can still take it back.
    if (lineIndex < headAt && isRemark(line)) {
      rows.push({ name: '', trans: line, phone: '', title, line: raw })
      continue
    }
    // "v. 放弃" without a word above it. "a. apple" is a list with letters.
    const isLoneMeaning = kind === 'pos' && HAN.test(line) && !/[A-Za-z]{3}/.test(line.replace(POS_LINE, ''))
    // Only words, with commas between them.
    const parts = !cells && !HAN.test(line) && /[,，;；]/.test(line) ? line.split(/[,，;；]/).filter((part) => clean(part)) : [line]
    for (const part of parts) {
      const isUnderHead = cells && cells.length === headCells.length && headCells.some((cell) => WORD_HEAD.test(cell))
      const inOneCell = cells && isUnderHead ? fromWordCell(cells, headCells) : undefined
      const found = inOneCell
        ? inOneCell
        : isLoneMeaning
          ? { name: '', trans: line, phone: '' }
          : !cells
            ? fromLine(part)
            : isUnderHead
              ? fromColumns(cells, headCells)
              : fromCells(cells)
      found.name = normalizeName(found.name)
      const key = isExcelError(found.name) ? '' : found.name.toLowerCase()
      const first = key ? seen.get(key) : undefined
      if (first !== undefined) {
        merged++
        const { trans } = rows[first]
        if (!cells && parts.length === 1) open = { row: rows[first], before: trans, own: found.trans }
        if (!trans) rows[first].trans = found.trans
        // "bank 银行" and "bank 河岸" are one word with two meanings.
        else if (found.trans && !trans.split('；').includes(found.trans)) rows[first].trans = `${trans}；${found.trans}`
        continue
      }
      if (key) seen.set(key, rows.length)
      const doubt = inOneCell && inOneCell.trans ? 'oneCell' : isDitto(found.trans) ? 'ditto' : undefined
      rows.push({ ...found, title, line: raw, ...(cells ? { isInTable: true } : {}), ...(doubt ? { doubt } : {}) })
      if (key && !cells && parts.length === 1) open = { row: rows[rows.length - 1], before: '', own: found.trans }
    }
  }
  // When most cells hold both, it is how the list was written, and nothing to look at row by row.
  if (rows.filter(({ doubt }) => doubt === 'oneCell').length > rows.length / 2) {
    rows.forEach((row) => row.doubt === 'oneCell' && delete row.doubt)
  }
  return { rows, merged, titles, separator }
}

export type RowIssue = 'noWord' | 'chinese' | 'affix' | 'tooLong' | 'symbol'

/** Why the user should look at a row before it is saved. */
export function findIssue(rawName: string): RowIssue | undefined {
  const name = rawName.trim()
  if (!name || isExcelError(name)) return 'noWord'
  if (HAN.test(name)) return 'chinese'
  if (/^-|-$/.test(name)) return 'affix'
  if (name.length > 60 || name.split(' ').length > 8) return 'tooLong'
  if (/[^A-Za-z0-9' .\-éèêàçñöüäï/&]/.test(name)) return 'symbol'
  return undefined
}
