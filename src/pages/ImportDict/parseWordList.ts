/** A row of what the user has pasted or uploaded, before the user has looked at it. */
export type ParsedRow = {
  name: string
  trans: string
  phone: string
  /** The heading that the row stands under: "Unit 1". */
  title: string
  /** The line as the user wrote it. */
  line: string
}

export type ParsedList = {
  rows: ParsedRow[]
  /** How many rows repeated a word that was already there. */
  merged: number
  titles: string[]
  separator: string
}

const HAN = /[\u3400-\u9fff]/
const HEAD =
  /^(#+\s*.+|(unit|day|lesson|chapter|list|module|week|part)\s*[-_]?\s*\d+\s*[^|\t]{0,30}|第\s*[\d一二三四五六七八九十百]+\s*[章单课天周].{0,30})$/i
const POS = /(?:^|\s)(n|v|vt|vi|adj|adv|prep|conj|pron|int|phr|num|art|aux|det|abbr)(?:\.|(?=\s*[\u3400-\u9fff（(]))/i
const HEADER_CELL =
  /^(word|words|name|term|english|英文|英语|单词|词汇|词组|meaning|translation|trans|definition|chinese|中文|释义|意思|翻译|解释|phonetic|音标|序号|no\.?|#)$/i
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

/** Excel puts quotes around a cell with several lines. The lines become one, so that they stay in their cell. */
const joinCellLines = (text: string) =>
  text.replace(/(^|[\t,])"((?:[^"]|""){1,2000})"(?=[\t,\r\n]|$)/gm, (cell, before: string, inner: string, offset: number) => {
    if (!/[\r\n]/.test(inner)) return cell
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

/** The character between the columns, when most lines have one. */
function findSeparator(allLines: string[]): string {
  // The head of a table is in Chinese also where the words are not. In a short list that would count too much.
  const isHead = (line: string) =>
    /[\t|,，]/.test(line) && line.split(/[\t|,，]/).every((cell) => !clean(cell) || HEADER_CELL.test(clean(cell)))
  const lines = allLines.length > 1 && isHead(allLines[0]) ? allLines.slice(1) : allLines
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

type Found = Pick<ParsedRow, 'name' | 'trans' | 'phone'>

function fromCells(allCells: string[]): Found {
  const cells = allCells.filter((cell, index) => !(index === 0 && /^\d+[.、)]?$/.test(cell)))
  const nameAt = cells.findIndex((cell) => cell && !HAN.test(cell) && /[A-Za-z]/.test(cell) && !PHONETIC.test(cell))
  if (nameAt < 0) return { name: '', trans: cells.join(' ').trim(), phone: '' }
  const rest = cells.filter((cell, index) => index !== nameAt && cell)
  const phone = rest.find((cell) => !HAN.test(cell) && (PHONETIC.test(cell) || PHONETIC_LETTER.test(cell))) ?? ''
  const meanings = rest.filter((cell) => cell !== phone)
  // "n." in a column of its own goes before the meaning.
  const trans = meanings
    .map((cell, index) => (/^[a-z]{1,4}\.?$/i.test(cell) && meanings[index + 1] ? cell.replace(/\.?$/, '. ') : `${cell}；`))
    .join('')
    .replace(/；$/, '')
  return { name: toHalfWidth(cells[nameAt]), trans, phone: phone.replace(/^[/[]|[/\]]$/g, '') }
}

function fromLine(raw: string): Found {
  let line = clean(raw)
    .replace(/^[-*•·]\s+/, '')
    .replace(/^\(?\d+[.、)]\s*/, '')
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
  // The first row with cells can be the head of the table. An AI repeats it above every group.
  let head: string | undefined
  let isFirst = true
  const lines = joinCellLines(text.replace(/^\ufeff/, ''))
    .split(/\r\n|\r|\n|\u2028/)
    .map((line) => line.replace(/[\u200b\ufeff]/g, ''))
    // What an AI wraps its answer in, and the rule below the head of a table in Markdown.
    .filter((line) => !/^\s*```/.test(line) && !/^\s*\|?\s*:?-{3,}/.test(line))
    // A table in Markdown has a bar at both ends.
    .map((line) => (/^\s*\|.*\|\s*$/.test(line) ? line.trim().slice(1, -1) : line))
  const separator = findSeparator(lines.filter((line) => clean(line) && !HEAD.test(clean(line))))
  const isComma = separator === ',' || separator === '，'

  for (const raw of lines) {
    const line = clean(raw)
    if (!line) continue
    if (HEAD.test(line) && !(separator && line.includes(separator))) {
      title = line.replace(/^#+\s*/, '')
      titles.push(title)
      continue
    }
    let cells: string[] | undefined
    if (separator && (separator === ',' ? csvCells(line, separator).length > 1 : line.includes(separator))) {
      cells = separator === ',' ? csvCells(line, separator) : line.split(separator).map(clean)
      // With a comma only the first one parts the columns, the others belong to the meaning.
      const afterFirst = line.slice(line.indexOf(separator) + 1)
      if (isComma && cells.length > 2 && !/^"/.test(afterFirst.trim()) && !cells.slice(1).some((cell) => PHONETIC.test(cell))) {
        cells = [clean(line.slice(0, line.indexOf(separator))), clean(afterFirst)]
      }
      if (isFirst && cells.filter(Boolean).every((cell) => HEADER_CELL.test(cell))) head = line
    }
    isFirst = false
    if (line === head) continue
    // Only words, with commas between them.
    const parts = !cells && !HAN.test(line) && /[,，;；]/.test(line) ? line.split(/[,，;；]/).filter((part) => clean(part)) : [line]
    for (const part of parts) {
      const found = cells ? fromCells(cells) : fromLine(part)
      found.name = normalizeName(found.name)
      const key = found.name.toLowerCase()
      const first = key ? seen.get(key) : undefined
      if (first !== undefined) {
        merged++
        const { trans } = rows[first]
        if (!trans) rows[first].trans = found.trans
        // "bank 银行" and "bank 河岸" are one word with two meanings.
        else if (found.trans && !trans.split('；').includes(found.trans)) rows[first].trans = `${trans}；${found.trans}`
        continue
      }
      if (key) seen.set(key, rows.length)
      rows.push({ ...found, title, line: raw })
    }
  }
  return { rows, merged, titles, separator }
}

export type RowIssue = 'noWord' | 'chinese' | 'affix' | 'tooLong' | 'symbol'

/** Why the user should look at a row before it is saved. */
export function findIssue(rawName: string): RowIssue | undefined {
  const name = rawName.trim()
  if (!name) return 'noWord'
  if (HAN.test(name)) return 'chinese'
  if (/^-|-$/.test(name)) return 'affix'
  if (name.length > 60 || name.split(' ').length > 8) return 'tooLong'
  if (/[^A-Za-z0-9' .\-éèêàçñöüäï/&]/.test(name)) return 'symbol'
  return undefined
}
