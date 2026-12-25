/* Turns a pasted text into English sentences that can be typed on any keyboard. */

/** About 50,000 words, enough for a novel. */
const MAX_LENGTH = 300_000
/** A longer sentence does not fit into one glance, and takes too long to finish. */
const MAX_WORDS = 28
/** The same for a run of words without any punctuation. */
const MAX_BARE_WORDS = 18

const HAN = '\\u3400-\\u9fff\\uf900-\\ufaff'
/** Chinese, Japanese and Korean. */
const CJK = `${HAN}\\u3040-\\u30ff\\uac00-\\ud7af\\u3100-\\u312f`
const CJK_MARKS = '\\u3000-\\u303f\\uff00-\\uff0f\\uff1a-\\uff20\\uff3b-\\uff40\\uff5b-\\uff65“”‘’…—·'
const CJK_LETTER = new RegExp(`[${CJK}]`, 'g')
const CJK_START = new RegExp(`^[\\s${CJK_MARKS}\\d]*[${CJK}]`)
const CJK_RUN = new RegExp(`[（《〈「『【“‘]*[${CJK}](?:[${CJK}${CJK_MARKS}\\d\\s]*[${CJK}])?[${CJK_MARKS}]*`, 'g')
const LINK = /(?:https?:\/\/|www\.)[^\s<>"'，。）]+[^\s<>"'，。）.,!?;:)]|[\w.+-]+@[\w-]+\.[\w.-]*\w/gi

/** What English keyboards do not have. An é stays, because typing an e for it is right. */
const PLAIN: Record<string, string | undefined> = {
  '‘': "'",
  '’': "'",
  '‚': ',',
  '‛': "'",
  '′': "'",
  ʼ: "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '‟': '"',
  '″': '"',
  '«': '"',
  '»': '"',
  '‐': '-',
  '‑': '-',
  '‒': '-',
  '−': '-',
  '…': '...',
  '⁄': '/',
  '×': 'x',
  '•': ' ',
  '·': ' ',
  '。': '. ',
  '、': ', ',
  '「': '"',
  '」': '"',
  '《': '"',
  '》': '"',
  ß: 'ss',
  æ: 'ae',
  Æ: 'Ae',
  œ: 'oe',
  Œ: 'Oe',
  ø: 'o',
  Ø: 'O',
  ł: 'l',
  Ł: 'L',
  đ: 'd',
  Đ: 'D',
  ð: 'd',
  þ: 'th',
  ı: 'i',
  '€': 'EUR ',
  '£': 'GBP ',
  '°': ' degrees ',
  '½': '1/2',
  '¼': '1/4',
  '¾': '3/4',
}

/** What was left out, so that the user is told. */
export type Removed = 'chinese' | 'links' | 'times' | 'bullets' | 'footnotes' | 'emoji' | 'symbols'

export type CleanLine = { text: string; paragraph: number }

export type CleanText = {
  /** Empty when nothing can be typed. */
  lines: CleanLine[]
  /** How often each kind was left out. */
  removed: Partial<Record<Removed, number>>
  isCode: boolean
  /** Whether the end is missing, because the text is too long. */
  isCut: boolean
}

/** Patterns get slow in a very long row, such as a whole book without a line break. */
const CHUNK_LENGTH = 3000

function toChunks(row: string): string[] {
  const chunks: string[] = []
  for (let rest = row; rest; ) {
    const space = rest.length > CHUNK_LENGTH ? rest.lastIndexOf(' ', CHUNK_LENGTH) : -1
    const end = rest.length <= CHUNK_LENGTH ? rest.length : space > 0 ? space + 1 : CHUNK_LENGTH
    chunks.push(rest.slice(0, end))
    rest = rest.slice(end)
  }
  return chunks
}

const toWords = (text: string) => text.split(/\s+/).filter(Boolean)
const hasWord = (text: string) => /[a-z0-9]/i.test(text)
const getMedian = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0
const countMatches = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0

export const countWords = (lines: { text: string }[]) => lines.reduce((sum, { text }) => sum + toWords(text).filter(hasWord).length, 0)

const CODE_ROW =
  /[{};]\s*$|=>|[!=]==?\s|\w\(.*\)\s*[;{:]|^\s*(import|const|let|var|def|function|return|#include|public|class)\b.*[({;:='"<]/

const looksLikeCode = (rows: string[]) => rows.length > 1 && rows.filter((row) => CODE_ROW.test(row)).length / rows.length >= 0.4

/** In subtitles. */
const TIME_ROW = /-->|^\s*\(?\d{1,2}:\d{2}(:\d{2})?\)?\s*$/

/** Leaves out what cannot be typed, and replaces what a keyboard does not have. Counts it in `removed`. */
function cleanRow(raw: string, removed: CleanText['removed'], isCode: boolean): string {
  let row = raw
  const count = (kind: Removed) => {
    removed[kind] = (removed[kind] ?? 0) + 1
  }
  const take = (pattern: RegExp, kind: Removed, replacement = ' ') => {
    row = row.replace(pattern, () => {
      count(kind)
      return replacement
    })
  }

  // The numbers and times of subtitles, and the times of lyrics.
  if (/^\s*\d+\s*$/.test(row) || TIME_ROW.test(row)) {
    count('times')
    return ''
  }
  if (/^\s*\[(?!\d+\])[^\]]*\]\s*$/.test(row)) return ''
  take(/\[\d{1,2}:\d{2}(?:[.:]\d+)?\]|^\s*\d{1,2}:\d{2}(?::\d{2})?\s+(?=[A-Za-z"'“])/g, 'times')

  if (!isCode) {
    row = row.replace(/!?\[([^\]]*)\]\((?:[^()\s]|\([^()]*\))*\)/g, (_, text: string) => {
      count('links')
      return text
    })
    row = row
      .replace(/^\s*(?:#{1,6}|>+)\s+/, '')
      .replace(/(\*\*|__|`)(?=\S)(.*?\S)\1/g, '$2')
      .replace(/(^|[\s(])\*(\S(?:.*?\S)?)\*(?=[\s).,!?;:]|$)/g, '$1$2')
    take(/^\s*(?:[-*+•·▪◦●○■□➤✓✔]|\(?\d{1,2}[.)]|\(?[a-zA-Z]\))\s+/g, 'bullets', '')
    // Of Wikipedia.
    take(/\[(?:\d+|[a-z]|citation needed|note \d+)\]/gi, 'footnotes', '')
    row = row.replace(/<\/?[a-z][^<>]*>/gi, ' ')
  }
  const linkCount = removed.links
  take(LINK, 'links')
  // "Read more at" says nothing without the link.
  if (removed.links !== linkCount && !/[.!?]\s*$/.test(row) && countMatches(row, /[a-z]+/gi) <= 4) return ''

  const cjkCount = countMatches(row, CJK_LETTER)
  if (cjkCount > 0) {
    count('chinese')
    // A Chinese sentence with a few English words makes no sense without the rest.
    if (CJK_START.test(row) && cjkCount >= countMatches(row, /[a-z][a-z'’-]*/gi) * 2) return ''
    // The English punctuation beside it can belong to the whole sentence.
    row = row.replace(CJK_RUN, ' ').replace(/"\s*"/g, ' ')
  }
  row = row.replace(/\s*[—–―⸺]+\s*/g, (dash, at: number) =>
    /\d/.test(row[at - 1] ?? '') && /\d/.test(row[at + dash.length] ?? '') ? '-' : ' - ',
  )
  row = Array.from(row, (character) => PLAIN[character] ?? character)
    .join('')
    .normalize('NFKC')
  take(/\p{Extended_Pictographic}(?:[\u{1f3fb}-\u{1f3ff}\p{Extended_Pictographic}]|\ufe0f|\u200d)*|[\u{1f1e6}-\u{1f1ff}]{2}/gu, 'emoji')
  // Only what is on the keyboard, and Latin letters with an accent.
  row = Array.from(row, (character) => {
    if (/[\x20-\x7e]/.test(character) || /^[a-z][\u0300-\u036f]*$/i.test(character.normalize('NFD'))) return character
    if (/\s/.test(character)) return ' '
    if (!/[\p{L}\p{S}\p{N}]/u.test(character)) return ''
    count('symbols')
    return ' '
  }).join('')
  if (!isCode) {
    row = row
      .replace(/\(\s*[,;.\s]*\)|\[\s*\]/g, ' ')
      .replace(/\s+([,.;:!?])(?=\s|$)/g, '$1')
      .replace(/([,;:])[,;:]+/g, '$1')
      .replace(/^\s*[,;:!?]+/, '')
      // A missing space after a sentence or a comma.
      .replace(/([a-z]{2}[.!?])(?=[A-Z][a-z])/g, '$1 ')
      .replace(/([a-z],)(?=[a-z])/gi, '$1 ')
  }
  // As long as this, it is a key or a number, not a word.
  take(/\S{41,}/g, 'symbols')
  return row.replace(/\s+/g, ' ').trim()
}

const KEEPS_HYPHEN =
  /(?:^|\s)(?:well|self|non|ex|half|high|low|long|short|co|anti|all|cross|two|three|four|five|six|seven|eight|nine|ten|\w+ty)-$/i

function joinWrapped(rows: string[]): string {
  return rows.reduce((text, row) => {
    const isSplitWord = /[a-z]-$/i.test(text) && /^[a-z]/.test(row)
    if (!isSplitWord) return `${text} ${row}`
    return (KEEPS_HYPHEN.test(text) ? text : text.slice(0, -1)) + row
  })
}

/** PDF files and mails break the rows in the middle of a sentence, which has to be undone. Poems and lyrics keep theirs. */
function joinRows(rows: string[]): string[][] {
  const blocks: string[][] = [[]]
  rows.forEach((row) => (row ? blocks[blocks.length - 1].push(row) : blocks.push([])))

  return blocks
    .filter((block) => block.length > 0)
    .map((block) => {
      if (block.length < 2) return block
      const breaks = block.slice(1).map((next, index) => ({ isMiddle: !/[.!?:;"')]$/.test(block[index]), isLower: /^[a-z]/.test(next) }))
      const middleShare = breaks.filter(({ isMiddle }) => isMiddle).length / breaks.length
      const lowerShare = breaks.filter(({ isMiddle, isLower }) => isMiddle && isLower).length / breaks.length
      const upperCount = block.filter((row) => /^[^a-z]*[A-Z]/.test(row)).length
      const full = getMedian(block.slice(0, -1).map((row) => row.length))
      const evenShare = block.slice(0, -1).filter((row) => Math.abs(row.length - full) <= full * 0.25).length / (block.length - 1)
      // The rows of a poem begin with a capital letter, so some of these have to begin with a small one.
      const isWrapped =
        upperCount > 0 &&
        ((lowerShare >= 0.5 && full >= 25) || (lowerShare >= 0.25 && full >= 45 && evenShare >= 0.7 && middleShare >= 0.5))
      if (isWrapped) return [joinWrapped(block)]

      // Subtitles without punctuation have only a few words in each row.
      const isBare = !/[.!?]/.test(block.join('')) && upperCount <= block.length * 0.2 && block.length >= 4
      return isBare && getMedian(block.map((row) => toWords(row).length)) <= 3 ? [block.join(' ')] : block
    })
}

/** A name or a number comes after these, not a new sentence. */
const TITLES =
  /^\W*(?:Mr|Mrs|Ms|Mx|Dr|Prof|St|Gen|Sen|Rep|Gov|Capt|Lt|Col|Sgt|Rev|Hon|Mt|Ft|vs|cf|e\.g|i\.e|Fig|Figs|Eq|Vol|pp|approx|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|Mon|Tues?|Wed|Thurs?|Fri)\.$/
/** These can be the end of a sentence, when the next word looks like the start of one. */
const ABBREVIATIONS = /^\W*(?:(?:[A-Za-z]\.){2,}|Ph\.D\.|(?:Inc|Ltd|Co|Corp|Jr|Sr|etc|Ave|Blvd|Rd|al|a\.m|p\.m)\.)["')]*$/
const STARTERS =
  /^["'(]*(?:The|A|An|It|He|She|They|We|You|I|This|That|These|Those|But|And|So|In|On|At|For|If|When|While|As|There|Then|His|Her|Our|My|Their|Its|What|Who|Why|How|After|Before|Since|However|Now|No|Yes|Some|Many|Most|All|One|To|From|By|With)\b/

function isEndOfSentence(word: string, next: string | undefined): boolean {
  if (!/[.!?]["')\]]*$/.test(word)) return false
  if (next === undefined) return true
  if (!/^["'([]*[A-Z0-9À-Þ]/.test(next)) return false
  if (/[!?]["')\]]*$/.test(word)) return true
  if (TITLES.test(word)) return false
  if (/^\W*No\.$/.test(word)) return !/^\d/.test(next)
  // An initial, as in "J. K. Rowling". An "I." is the end of a sentence more often.
  if (/^\W*[A-HJ-Z]\.$/.test(word)) return false
  return !ABBREVIATIONS.test(word) || STARTERS.test(next)
}

const JOINTS = /^(?:and|but|or|so|because|which|who|that|when|while|where|if|then|to|with|from|for|as|after|before)$/i

/** Parts a long sentence at its punctuation or before a conjunction, and anywhere if it has neither. */
function splitLong(words: string[]): string[][] {
  const parts: string[][] = []
  let lastMark = words.length - 1
  while (lastMark >= 0 && !/[.!?,;:]["')]*$/.test(words[lastMark])) lastMark--

  for (let start = 0; ; ) {
    const length = words.length - start
    const max = lastMark >= start ? MAX_WORDS : MAX_BARE_WORDS
    if (length <= max) return [...parts, words.slice(start)]
    const goal = length <= max * 2 ? length / 2 : max * 0.7
    const getScore = (at: number) => {
      const before = words[start + at - 1]
      const next = words[start + at]
      const fit = /[;:]["')]*$/.test(before) || next === '-' ? 12 : /,["')]*$/.test(before) ? 9 : JOINTS.test(next) ? 5 : 0
      return fit - Math.abs(at - goal) * 0.8
    }
    let best = 5
    for (let at = 6; at <= Math.min(length - 5, max); at++) if (getScore(at) > getScore(best)) best = at
    parts.push(words.slice(start, start + best))
    start += best
  }
}

function toSentences(row: string): string[] {
  const sentences: string[][] = [[]]
  const words = toWords(row).filter((word) => hasWord(word) || word === '-' || word === '&' || /\p{L}/u.test(word))
  words.forEach((word, index) => {
    sentences[sentences.length - 1].push(word)
    if (isEndOfSentence(word, words[index + 1])) sentences.push([])
  })

  // "No. Why?" is one, so that the user does not stop after every second word.
  const merged: string[][] = []
  sentences
    .filter((sentence) => sentence.length > 0)
    .forEach((sentence) => {
      const last = merged[merged.length - 1]
      if (last && (last.length <= 2 || sentence.length <= 2) && last.length + sentence.length <= 12) last.push(...sentence)
      else merged.push([...sentence])
    })
  return merged.flatMap(splitLong).map((sentence) => sentence.join(' ').replace(/^(?:- )+|(?: -)+$/g, ''))
}

export function cleanText(input: string): CleanText {
  const removed: CleanText['removed'] = {}
  // Without the characters that nobody sees. One of them holds emoji together.
  let source = input.replace(/\r\n?|\u2028|\u2029/g, '\n').replace(/\u200b|\u200c|\u2060|\ufeff|\u00ad/g, '')
  const isCut = source.length > MAX_LENGTH
  if (isCut) source = source.slice(0, MAX_LENGTH).replace(/\S*$/, '')

  const rawRows = source.split('\n')
  const filledRows = rawRows.filter((row) => row.trim())
  const isCode = looksLikeCode(filledRows)
  // A row of Chinese is no empty row. Otherwise each line of a song with its translation would be a paragraph.
  const rows = rawRows.flatMap((raw) => {
    const row = toChunks(raw.replace(/[\x21-\x7e]{300,}/g, ' ').replace(/\s{2,}/g, ' '))
      .map((chunk) => cleanRow(chunk, removed, isCode))
      .filter(Boolean)
      .join(' ')
    return row || !raw.trim() ? [row] : []
  })

  // In subtitles, a sentence often goes on in the next one.
  const isSubtitle = rawRows.filter((row) => TIME_ROW.test(row)).length >= Math.max(2, filledRows.length * 0.2)
  const typedRows = rows.filter(Boolean)
  const blocks = isCode ? [typedRows] : isSubtitle ? [[typedRows.join(' ')]] : joinRows(rows)
  const lines = blocks.flatMap((block, paragraph) =>
    block
      .flatMap((row) => (isCode ? splitLong(toWords(row)).map((words) => words.join(' ')) : toSentences(row)))
      .filter((text) => /[a-z]/i.test(text))
      .map((text) => ({ text, paragraph })),
  )
  return { lines, removed, isCode, isCut }
}
