import { HAN, HEAD, POS_LINE, isExcelError, isPhonetic, withoutNumber } from './parseWordList'
import type { Sheet } from './readExcel'

type Kind = 'word' | 'phone' | 'pos' | 'meaning' | 'group' | 'other'

/** What the name of a column says about it. The first that fits counts: "单词音标" is about how it is said. */
const HEAD_KINDS: [Kind, RegExp][] = [
  ['phone', /音标|发音|读音|^[英美]音?$|phonetic|pronunciation|^ipa$/i],
  ['other', /例句|例子|造句|短文|备注|笔记|助记|记忆|词根|词频|频[率次]|同义|近义|反义|派生|变形|搭配|用法|图片|音频|页码|序号|编号|掌握/i],
  [
    'other',
    /example|sentence|note|remark|synonym|antonym|frequency|image|audio|^(no\.?|#|id|index)$|英英|英文(释义|解释)|英语(释义|解释)/i,
  ],
  ['pos', /^(词性|词类|pos|part\s*of\s*speech)$/i],
  ['meaning', /释义|意思|意义|词义|含义|解释|翻译|译文|中文|汉语|汉译|meaning|translation|definition|chinese|^(trans|释)$/i],
  ['group', /^(单元|章节?|课次?|课文|课程|分组|组别?|分类|类别|模块|天数?|unit|chapter|lesson|day|list|group|module|week|category)$/i],
  [
    'word',
    /^(核心|重点|必背|高频|常用)?(英[文语])?(单词|词汇|生词|词条|词组|短语|单字)(表|列表)?$|^(英[文语]|原[形型])$|^(words?|vocabulary|english|terms?|names?|phrases?|words? & phrases?)$/i,
  ],
]

/** "单词 (Word)" is "单词", and "Word 单词" also: the part in Chinese or the whole. */
function getHeadKind(cell: string): Kind | undefined {
  const name = cell.replace(/[\s*:：]+/g, ' ').trim()
  if (!name || name.length > 24) return undefined
  const han = name.replace(/[^\u3400-\u9fff]/g, '')
  const plain = name.replace(/\s*[(（【[].*$/, '').trim()
  for (const text of [name, plain, han]) {
    const found = text && HEAD_KINDS.find(([, pattern]) => pattern.test(text))
    if (found) return found[0]
  }
  return undefined
}

/** What was not taken from the file, so that the user can tell whether it matters. */
export type ReadingNotes = {
  sheets: string[]
  columns: string[]
  /** Titles, and what stands above the table. */
  rows: string[]
  /** How many cells have an error of Excel in them, or a formula that was never worked out. */
  errors: number
}

const isPos = (cell: string) =>
  /^[a-z./&,，、\s]{1,16}$/i.test(cell) && (POS_LINE.test(cell) || /^(n|v|vt|vi|adj|adv|prep|conj|pron|int|num|art|aux|phr)$/i.test(cell))
/** "He abandoned it." and "Are you able?", but not "a.m." or "and so on." */
const isSentence = (cell: string) => {
  const count = cell.split(/\s+/).length
  return count > 1 && (/[?!]$/.test(cell) || (cell.endsWith('.') && (count > 3 || /^[A-Z]/.test(cell))))
}
/** One word or a phrase, as opposed to a sentence, a part of speech or a number. */
const isWord = (cell: string) =>
  /^[A-Za-z\uff21-\uff5a\u00c0-\u024f'’(][^\u3400-\u9fff]*$/.test(cell) &&
  cell.split(/\s+/).length <= 6 &&
  !isSentence(cell) &&
  !isPhonetic(cell) &&
  !isPos(cell)

const tidy = (cell: string | undefined) =>
  (cell ?? '')
    .trim()
    .replace(/[\t\u00a0\u3000]+/g, ' ')
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\s*[\r\n]+\s*/g, '；')
    .trim()

/** What the cells of a column are, when no head says it. */
function guessKind(cells: string[]): Kind {
  const filled = cells.filter((cell) => cell && !isExcelError(cell))
  if (filled.length === 0) return 'other'
  const has = (test: (cell: string) => boolean, share: number) => filled.filter(test).length >= filled.length * share
  if (has(isPhonetic, 0.6)) return 'phone'
  if (has(isPos, 0.6)) return 'pos'
  if (has((cell) => isWord(withoutNumber(cell)), 0.6)) return 'word'
  // The translation of an example is a whole sentence.
  if (has((cell) => HAN.test(cell), 0.5) && !has((cell) => /[。！？!?]$/.test(cell), 0.5)) return 'meaning'
  return 'other'
}

const EXAMPLE_HEAD = /例句|例子|造句|example|sentence/i
const TRANSLATION_HEAD = /^(例?句?翻译|中文翻译|译文|中文|汉语|汉译|(chinese )?translation|chinese|trans)$/i
/** "翻译 2" and "翻译（2）" are the second "翻译". */
const toNumbered = (head: string): [string, string] => {
  const [, name, number] = head.trim().match(/^(.*?)[\s_-]*[(（]?([\d①-⑳]*)[)）]?$/) ?? [head, head, '']
  return [name, number]
}

/** "例句, 翻译": what stands behind an example is its translation, when another column has the meaning. */
function leaveOutTranslations(kinds: Kind[], headRow: string[], isLikeSentences: (column: number) => boolean) {
  const heads = Array.from(headRow, (head) => toNumbered(head ?? ''))
  const isOfExample = kinds.map((kind, at) => {
    const [name, number] = heads[at] ?? ['', '']
    if (kind !== 'meaning' || !TRANSLATION_HEAD.test(name)) return false
    // "例句1, 例句2, 翻译1, 翻译2" belong together by their numbers.
    return EXAMPLE_HEAD.test(headRow[at - 1] ?? '') || (!!number && heads.some((head) => EXAMPLE_HEAD.test(head[0]) && head[1] === number))
  })
  const hasMeaning = kinds.some((kind, at) => kind === 'meaning' && !isOfExample[at])
  isOfExample.forEach((isLeftOut, at) => isLeftOut && (hasMeaning || isLikeSentences(at)) && (kinds[at] = 'other'))
}

/** The column with Chinese in it, when each of its cells ends like a sentence. The translation of an example does, too. */
function findSentences(columns: string[][], isUnknown: (column: number) => boolean): number {
  const isMostly = (cells: string[], test: (cell: string) => boolean) => {
    const filled = cells.filter(Boolean)
    return filled.length > 0 && filled.filter(test).length >= filled.length / 2
  }
  return columns.findIndex(
    (cells, at) => isUnknown(at) && isMostly(cells, (cell) => HAN.test(cell)) && !isMostly(columns[at - 1] ?? [], isSentence),
  )
}

type Column = { kind: Kind; at: number }

/** Words can stand side by side to save paper: 单词, 释义, 单词, 释义. Each block has the columns of one word. */
function toBlocks(kinds: Kind[]): Column[][] {
  const columns = kinds.map((kind, at) => ({ kind, at }))
  const starts = columns.filter(({ kind }) => kind === 'word').map(({ at }) => at)
  if (starts.length < 2) return [columns]
  const width = kinds.length / starts.length
  if (Number.isInteger(width) && kinds.every((kind, at) => kind === kinds[at % width])) {
    return starts.map((_, i) => columns.slice(i * width, (i + 1) * width))
  }
  const blocks = starts.map((start, i) => columns.slice(i === 0 ? 0 : start, starts[i + 1]))
  // "单词, 过去式, 释义" is about one word.
  if (blocks.every((block) => block.some(({ kind }) => kind === 'meaning'))) return blocks
  return [columns.map((column) => (column.kind === 'word' && column.at !== starts[0] ? { ...column, kind: 'other' } : column))]
}

type Entry = { group: string } | { word: string; phone: string; meaning: string }

type Table = { entries: Entry[] } & Pick<ReadingNotes, 'columns' | 'rows' | 'errors'>

/** 0 is "A", 27 is "AB". */
const toLetters = (column: number): string =>
  (column < 26 ? '' : toLetters(Math.floor(column / 26) - 1)) + String.fromCharCode(65 + (column % 26))

/** The words of a table with their meanings, or undefined when it is not clear which column has the words. */
function readTable({ rows: sparse, merges }: Sheet): Table | undefined {
  // The rows keep their numbers, which the merges go by.
  const rows = new Map<number, string[]>()
  sparse.forEach((cells, index) => rows.set(index, cells.map(tidy)))
  const numbers = Array.from(rows.keys())
  const width = Array.from(rows.values()).reduce((most, cells) => Math.max(most, cells.length), 0)

  const headAt = numbers.slice(0, 10).find((number) => {
    const cells = (rows.get(number) ?? []).filter(Boolean)
    const kinds = cells.map(getHeadKind)
    // "word, 单词" is a word like any other. A head names more than the word, and has no meaning in it.
    return kinds.includes('word') && kinds.some((kind) => kind && kind !== 'word') && kinds.filter(Boolean).length >= cells.length / 2
  })
  const headRow = headAt === undefined ? undefined : rows.get(headAt) ?? []
  const isHeading = (cells: string[]) => cells.filter(Boolean).length === 1 && HEAD.test(cells.find(Boolean) ?? '')
  // Above the head stands the title of the table, or that of the first group.
  let body = headAt === undefined ? numbers : numbers.filter((number) => number > headAt || isHeading(rows.get(number) ?? []))
  const leftOut = new Set(headAt === undefined ? [] : numbers.filter((number) => number < headAt && !isHeading(rows.get(number) ?? [])))

  const isTitle = (cells: string[]) => cells.filter(Boolean).length === 1 && width > 1
  const columnOf = (column: number) =>
    body
      .map((number) => rows.get(number) ?? [])
      .filter((cells) => !isTitle(cells))
      .map((cells) => cells[column] ?? '')
  const kinds = Array.from(
    { length: width },
    (_, column): Kind => (headRow ? getHeadKind(headRow[column] ?? '') ?? 'other' : guessKind(columnOf(column))),
  )
  if (headRow) {
    leaveOutTranslations(kinds, headRow, (column) => {
      const cells = columnOf(column).filter(Boolean)
      return cells.length > 0 && cells.filter((cell) => /[。！？!?]$/.test(cell)).length >= cells.length / 2
    })
  }
  const wordColumn = kinds.indexOf('word')
  if (wordColumn < 0) return undefined
  // A head with other names: "动物", "叫声" above "cat", "meow".
  const first = headRow ? undefined : body.find((number) => !isTitle(rows.get(number) ?? []))
  const firstCells = first === undefined ? [] : rows.get(first) ?? []
  // With a word in another column, the two can just be the wrong way round.
  if (first !== undefined && HAN.test(firstCells[wordColumn] ?? '') && !firstCells.some((cell) => /[A-Za-z]/.test(cell))) leftOut.add(first)
  if (!kinds.includes('meaning')) {
    // Nothing in the head says "释义", but a column without a known name has Chinese in it.
    const isUnknown = (kind: Kind, column: number) => kind === 'other' && !getHeadKind(headRow?.[column] ?? '')
    const clear = kinds.findIndex((kind, column) => isUnknown(kind, column) && guessKind(columnOf(column)) === 'meaning')
    const at =
      clear >= 0
        ? clear
        : findSentences(
            kinds.map((_, column) => columnOf(column)),
            (column) => isUnknown(kinds[column], column),
          )
    if (at >= 0) kinds[at] = 'meaning'
    else if (!headRow && kinds.filter((kind) => kind === 'word').length > 1) return undefined
  }

  // "2027 考研核心词汇" alone in its row is a title. One at the top is that of the table, several are those of groups.
  // "cat 猫" is a word with its meaning in one cell, and "CET-4 词汇" can only be told from it above a table without a head.
  const isLoose = (number: number, letters: RegExp) => {
    const cells = rows.get(number) ?? []
    const text = cells[wordColumn] ?? ''
    return isTitle(cells) && HAN.test(text) && !HEAD.test(text) && !letters.test(text)
  }
  body = body.filter((number) => !leftOut.has(number))
  const firstRow = Math.max(
    body.findIndex((number) => !isTitle(rows.get(number) ?? [])),
    0,
  )
  const above = body.slice(0, firstRow).filter((number) => isLoose(number, headRow ? /[A-Za-z]/ : /[a-z]/))
  const between = new Set(body.slice(firstRow).filter((number) => isLoose(number, /[A-Za-z]/)))
  if (above.length > 0 && (between.size > 0 || headRow)) between.add(above[above.length - 1])
  above.forEach((number) => !between.has(number) && leftOut.add(number))
  body = body.filter((number) => !leftOut.has(number))

  // A merged cell has its text in the first row only. It is said of every word beside it, unless it is the word.
  const acrossAt = new Map<number, number[]>()
  const isBelowWord = new Set<number>()
  const lastRow = numbers[numbers.length - 1] ?? 0
  // Merged cells do not overlap, so all of them together have no more rows than this.
  let steps = (lastRow + 1) * width
  for (const { top, left, bottom, right } of merges) {
    if (right > left) acrossAt.set(top, [...(acrossAt.get(top) ?? []), left])
    if (kinds[left] === 'word') {
      for (let number = top + 1; number <= Math.min(bottom, lastRow) && steps-- > 0; number++) isBelowWord.add(number)
    }
    const text = rows.get(top)?.[left]
    if (!text || (headAt !== undefined && top <= headAt) || kinds[left] === 'word') continue
    for (let number = top + 1; number <= Math.min(bottom, lastRow) && steps-- > 0; number++) {
      const cells = rows.get(number)
      if (cells) cells[left] = text
    }
  }

  let errors = 0
  const headLine = headRow?.join('\t')
  const blocks = toBlocks(kinds)
  const entries = blocks.flatMap((block) => {
    const entries: Entry[] = []
    const at = (kind: Kind) => block.filter((column) => column.kind === kind).map((column) => column.at)
    const wordAt = at('word')[0]
    // Who writes a meaning on several rows does so more than once. A word that is missing here and there was lost:
    // Excel reads "null" as nothing in some of the word lists that are passed around.
    const withoutWord = body.filter((number) => !rows.get(number)?.[wordAt] && at('meaning').some((column) => rows.get(number)?.[column]))
    const isRare = withoutWord.length < body.length * 0.05
    let group = ''
    const startGroup = (name: string) => {
      if (name && name !== group) entries.push({ group: name })
      group = name || group
    }
    for (const number of body) {
      const cells = rows.get(number) ?? []
      // Printed tables repeat the head on every page.
      if (cells.join('\t') === headLine) continue
      const [only, ...others] = cells.filter(Boolean)
      const isAcross = () => acrossAt.get(number)?.some((left) => cells[left] === only)
      if (only && others.length === 0 && (HEAD.test(only) || between.has(number) || isAcross())) {
        startGroup(only.replace(/^#+\s*/, ''))
        continue
      }
      startGroup(
        at('group')
          .map((column) => cells[column])
          .filter(Boolean)
          .join(' '),
      )
      const texts = (kind: Kind) => {
        const filled = at(kind)
          .map((column) => cells[column] ?? '')
          .filter(Boolean)
        const good = filled.filter((cell) => !isExcelError(cell))
        errors += filled.length - good.length
        return good
      }
      // In place of a word, the error stays for the user to see.
      const word = cells[wordAt] ?? ''
      if (isExcelError(word)) errors++
      const phone = texts('phone')[0] ?? ''
      const posText = texts('pos').join(' ')
      const pos = isPos(posText) && /[a-z]$/i.test(posText) ? `${posText}.` : posText
      const meanings = texts('meaning').join('；')
      const meaning = pos && !meanings.startsWith(pos) ? `${pos} ${meanings}`.trim() : meanings
      const last = entries[entries.length - 1]
      // One word with its meanings in several rows. When it is said in another way, it is another word.
      const isBelow = isBelowWord.has(number) || (!isRare && (!phone || (last && 'word' in last && phone === last.phone)))
      const isSameWord = !word && isBelow && last && 'word' in last && last.word
      if (isSameWord && meaning) {
        if (!last.meaning.split('；').includes(meaning)) last.meaning = [last.meaning, meaning].filter(Boolean).join('；')
      } else if (word || meaning) entries.push({ word, phone, meaning })
      else if (!headRow && isTitle(cells) && HAN.test(only)) leftOut.add(number)
    }
    return entries
  })

  const columns = blocks.flat().flatMap(({ kind, at }) => {
    const cells = kind === 'other' ? columnOf(at).filter(Boolean) : []
    // Numbers of the rows, or how often a word is used.
    return cells.some((cell) => !/^[\d.%]+$/.test(cell)) ? [headRow?.[at] || toLetters(at)] : []
  })
  const toTitle = (number: number) => (rows.get(number) ?? []).filter(Boolean).join(' ')
  return { entries, columns, rows: Array.from(leftOut, toTitle).filter(Boolean), errors }
}

const toLine = (entry: Entry, hasPhones: boolean) =>
  'group' in entry ? `# ${entry.group}` : [entry.word, ...(hasPhones ? [entry.phone] : []), entry.meaning].join('\t')
/** The names that a program gives to its sheets say nothing about the words. */
const isDefaultName = (name: string) => !name || /^(sheet|工作表|表格?)\s*\d*$/i.test(name)

/** In the text, a quote at the start of a cell can begin one with several lines. None goes over the end of a row. */
const closeRow = (line: string) => (/(^|[\t,])"/.test(line) ? `${line}\t` : line)

/**
 * The words of all sheets as the text that the user could have pasted, so that it can still be looked through and
 * changed.
 */
export function sheetsToText(sheets: Sheet[]): { text: string; notes: ReadingNotes } {
  const parts: { name: string; table?: Table; lines: string[] }[] = []
  const skipped = sheets.filter(({ isLeftOut }) => isLeftOut).map(({ name }) => name)
  for (const sheet of sheets.filter(({ isLeftOut }) => !isLeftOut)) {
    const table = readTable(sheet)
    const lines: string[] = []
    if (!table) sheet.rows.forEach((cells) => lines.push(cells.map(tidy).join('\t').replace(/\t+$/, '')))
    const hasWords = table ? table.entries.some((entry) => 'word' in entry && entry.word) : lines.some((line) => /[A-Za-z]{2}/.test(line))
    if (hasWords) parts.push({ name: sheet.name, table, lines })
    else skipped.push(sheet.name)
  }
  // Notes of the author beside a clear list of words: "说明", "Read me".
  const clear = parts.filter(({ table }) => table)
  const used = clear.length > 0 ? clear : parts
  parts.forEach((part) => !used.includes(part) && skipped.push(part.name))

  const tables = used.flatMap(({ table }) => table ?? [])
  const unique = (names: string[]) => Array.from(new Set(names))
  const notes: ReadingNotes = {
    sheets: skipped.filter(Boolean),
    columns: unique(tables.flatMap(({ columns }) => columns)),
    rows: unique(tables.flatMap(({ rows }) => rows)),
    errors: tables.reduce((sum, { errors }) => sum + errors, 0),
  }

  const hasPhones = tables.some(({ entries }) => entries.some((entry) => 'phone' in entry && entry.phone))
  const text = used.flatMap(({ name, table, lines }) => [
    ...(used.length > 1 && !isDefaultName(name) ? [`# ${name}`] : []),
    ...(table ? table.entries.map((entry) => toLine(entry, hasPhones)) : lines),
  ])
  const isBare = tables.every(({ entries }) => entries.every((entry) => 'group' in entry || (!entry.phone && !entry.meaning)))
  if (tables.length === 0 || isBare) {
    return { text: text.map((line) => closeRow(tables.length > 0 ? line.trim() : line)).join('\n'), notes }
  }
  return { text: [hasPhones ? '单词\t音标\t释义' : '单词\t释义', ...text].map(closeRow).join('\n'), notes }
}
