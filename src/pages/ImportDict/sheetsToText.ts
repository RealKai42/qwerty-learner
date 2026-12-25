import { HAN, HEAD, POS_LINE, isPhonetic } from './parseWordList'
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

const isPos = (cell: string) =>
  /^[a-z./&,，、\s]{1,16}$/i.test(cell) && (POS_LINE.test(cell) || /^(n|v|vt|vi|adj|adv|prep|conj|pron|int|num|art|aux|phr)$/i.test(cell))
/** One word or a phrase, as opposed to a sentence, a part of speech or a number. */
const isWord = (cell: string) =>
  /^[A-Za-z\uff21-\uff5a\u00c0-\u024f'’(][^\u3400-\u9fff]*$/.test(cell) &&
  cell.split(/\s+/).length <= 6 &&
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
  const filled = cells.filter(Boolean)
  if (filled.length === 0) return 'other'
  const has = (test: (cell: string) => boolean, share: number) => filled.filter(test).length >= filled.length * share
  if (has(isPhonetic, 0.6)) return 'phone'
  if (has(isPos, 0.6)) return 'pos'
  if (has(isWord, 0.6)) return 'word'
  // The translation of an example is a whole sentence.
  if (has((cell) => HAN.test(cell), 0.5) && !has((cell) => /[。！？!?]$/.test(cell), 0.5)) return 'meaning'
  return 'other'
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

/** The words of a table with their meanings, or undefined when it is not clear which column has the words. */
function readTable({ rows: sparse, merges }: Sheet): Entry[] | undefined {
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
  const body = headAt === undefined ? numbers : numbers.filter((number) => number > headAt || isHeading(rows.get(number) ?? []))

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
  const wordColumn = kinds.indexOf('word')
  if (wordColumn < 0) return undefined
  // A head with other names: "动物", "叫声" above "cat", "meow".
  const first = headRow ? undefined : body.find((number) => !isTitle(rows.get(number) ?? []))
  const firstWord = first === undefined ? '' : rows.get(first)?.[wordColumn] ?? ''
  if (first !== undefined && HAN.test(firstWord) && !/[A-Za-z]/.test(firstWord)) body.splice(body.indexOf(first), 1)
  if (!kinds.includes('meaning')) {
    // Nothing in the head says "释义", but a column without a known name has Chinese in it.
    const at = kinds.findIndex(
      (kind, column) => kind === 'other' && !getHeadKind(headRow?.[column] ?? '') && guessKind(columnOf(column)) === 'meaning',
    )
    if (at >= 0) kinds[at] = 'meaning'
    else if (!headRow && kinds.filter((kind) => kind === 'word').length > 1) return undefined
  }

  // A merged cell has its text in the first row only. It is said of every word beside it, unless it is the word.
  for (const { top, left, bottom } of merges) {
    const text = rows.get(top)?.[left]
    if (!text || (headAt !== undefined && top <= headAt) || kinds[left] === 'word') continue
    for (let number = top + 1; number <= Math.min(bottom, numbers[numbers.length - 1]); number++) {
      const cells = rows.get(number)
      if (cells) cells[left] = text
    }
  }

  const headLine = headRow?.join('\t')
  return toBlocks(kinds).flatMap((block) => {
    const entries: Entry[] = []
    const at = (kind: Kind) => block.filter((column) => column.kind === kind).map((column) => column.at)
    const wordAt = at('word')[0]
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
      const isAcross = () => merges.some(({ top, left, right }) => top === number && right > left && cells[left] === only)
      if (only && others.length === 0 && (HEAD.test(only) || isAcross())) {
        startGroup(only.replace(/^#+\s*/, ''))
        continue
      }
      startGroup(
        at('group')
          .map((column) => cells[column])
          .filter(Boolean)
          .join(' '),
      )
      const texts = (kind: Kind) =>
        at(kind)
          .map((column) => cells[column] ?? '')
          .filter(Boolean)
      const word = cells[wordAt] ?? ''
      const phone = texts('phone')[0] ?? ''
      const posText = texts('pos').join(' ')
      const pos = isPos(posText) && /[a-z]$/i.test(posText) ? `${posText}.` : posText
      const meanings = texts('meaning').join('；')
      const meaning = pos && !meanings.startsWith(pos) ? `${pos} ${meanings}`.trim() : meanings
      const last = entries[entries.length - 1]
      // One word with its meanings in several rows.
      if (!word && meaning && last && 'word' in last && last.word) {
        if (!last.meaning.split('；').includes(meaning)) last.meaning = [last.meaning, meaning].filter(Boolean).join('；')
      } else if (word || meaning) entries.push({ word, phone, meaning })
    }
    return entries
  })
}

const toLine = (entry: Entry, hasPhones: boolean) =>
  'group' in entry ? `# ${entry.group}` : [entry.word, ...(hasPhones ? [entry.phone] : []), entry.meaning].join('\t')
/** The names that a program gives to its sheets say nothing about the words. */
const isDefaultName = (name: string) => !name || /^(sheet|工作表|表格?)\s*\d*$/i.test(name)

/**
 * The words of all sheets as the text that the user could have pasted, so that it can still be looked through and
 * changed. `skipped` are the sheets without words.
 */
export function sheetsToText(sheets: Sheet[]): { text: string; skipped: string[] } {
  const parts: { name: string; entries?: Entry[]; lines: string[] }[] = []
  const skipped: string[] = []
  for (const sheet of sheets) {
    const entries = readTable(sheet)
    const lines: string[] = []
    if (!entries) sheet.rows.forEach((cells) => lines.push(cells.map(tidy).join('\t').replace(/\t+$/, '')))
    const hasWords = entries ? entries.some((entry) => 'word' in entry && entry.word) : lines.some((line) => /[A-Za-z]{2}/.test(line))
    if (hasWords) parts.push({ name: sheet.name, entries, lines })
    else skipped.push(sheet.name)
  }
  // Notes of the author beside a clear list of words: "说明", "Read me".
  const clear = parts.filter(({ entries }) => entries)
  const used = clear.length > 0 ? clear : parts
  parts.forEach((part) => !used.includes(part) && skipped.push(part.name))

  const hasPhones = used.some(({ entries }) => entries?.some((entry) => 'phone' in entry && entry.phone))
  const hasTable = used.some(({ entries }) => entries)
  const text = used.flatMap(({ name, entries, lines }) => [
    ...(used.length > 1 && !isDefaultName(name) ? [`# ${name}`] : []),
    ...(entries ? entries.map((entry) => toLine(entry, hasPhones)) : lines),
  ])
  const isBare = used.every(({ entries }) => entries?.every((entry) => 'group' in entry || (!entry.phone && !entry.meaning)))
  if (!hasTable) return { text: text.join('\n'), skipped }
  if (isBare) return { text: text.map((line) => line.trim()).join('\n'), skipped }
  return { text: [hasPhones ? '单词\t音标\t释义' : '单词\t释义', ...text].join('\n'), skipped }
}
