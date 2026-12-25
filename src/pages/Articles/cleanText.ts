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
const CJK_LETTER_ONCE = new RegExp(`[${CJK}]`)
/** The "n." between a word and its Chinese. */
const WORD_CLASS = new RegExp(
  `\\b(?:n|v|vt|vi|adj|adv|prep|conj|pron|int|num|art)\\.(?=\\s*[&/，,]?\\s*(?:(?:n|v|vt|vi|adj|adv|prep|conj|pron)\\.\\s*)*[（(]?[${CJK}])`,
  'g',
)
const CJK_START = new RegExp(`^[\\s${CJK_MARKS}\\d"'(\\[]*[${CJK}]`)
const CJK_RUN = new RegExp(`[（《〈「『【“‘]*[${CJK}](?:[${CJK}${CJK_MARKS}\\d\\s]*[${CJK}])?[${CJK_MARKS}]*`, 'g')
const LINK = /(?:https?:\/\/|www\.)[^\s<>"'，。）]+[^\s<>"'，。）.,!?;:)]/gi
const EMAIL = /<?[\w.+-]+@[\w-]+\.[\w.-]*\w>?/g
/** A sentence with an address in it makes no sense without it. A row with not much else is the address of the author. */
const MIN_WORDS_AROUND_EMAIL = 4
/** The tags of a page. "Press <Enter>" is no tag. */
const TAG =
  /<\/?(?:a|abbr|article|b|blockquote|br|button|center|cite|code|dd|del|details|div|dl|dt|em|figcaption|figure|font|footer|form|h[1-6]|header|hr|i|iframe|img|input|ins|kbd|label|li|main|mark|nav|ol|p|picture|pre|q|s|section|small|source|span|strong|style|sub|summary|sup|svg|table|tbody|td|th|thead|tr|u|ul|video)(?:\s[^<>]*)?\/?>/gi

/** How a word is said, in a word list or a textbook. */
const PHONETICS = /[/[][^/[\]\s]*[ˈˌːæɑɒɔəɜɛɪʊʌʃʒθðŋ][^/[\]]{0,30}[/\]]/g

/** How Chinese is said, behind it in brackets. */
const PINYIN = /[（(][^()（）]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][^()（）]*[)）]/g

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
  '÷': '/',
  '±': '+/-',
  '≤': '<=',
  '≥': '>=',
  '≠': '!=',
  '→': '->',
  '←': '<-',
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

const toPlain = (text: string) =>
  // The quote behind a full stop belongs to it.
  Array.from(text.replace(/。(?=["'”’」』)）\]])/g, '.'), (character) => PLAIN[character] ?? character)
    .join('')
    .normalize('NFKC')

/** What was left out, so that the user is told. */
export type Removed = 'chinese' | 'links' | 'times' | 'bullets' | 'footnotes' | 'emoji' | 'symbols'

export type CleanLine = {
  text: string
  paragraph: number
}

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
const hasLetter = (text: string) => /[\p{L}\d]/u.test(text)
const hasWord = (text: string) => /[a-z0-9]/i.test(text)
const getMedian = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0
const countMatches = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0

export const countWords = (lines: { text: string }[]) => lines.reduce((sum, { text }) => sum + toWords(text).filter(hasWord).length, 0)

const CODE_ROW =
  /[{};]\s*$|=>|[!=]==?\s|\w\(.*\)\s*[;{:]|^\s*(import|const|let|var|def|function|return|#include|public|class)\b.*[({;:='"<]/

/** Signs that stand on their own in a formula or in code. Typing them can be left out. */
const OPERATOR = /^(?:[-+*/=<>|%~^$@#&\\]|&&|\|\||\?\?|[-=~]>|<-|[=!<>]==?|[-+*/]=|\+\/-|\+\+|::)$/

/** Whether the word stays in the sentence. What is left of a table or a line is only signs at the start or the end. */
function toTypedWords(row: string): string[] {
  const words = toWords(row)
  const isText = (word: string) => hasWord(word) || /\p{L}/u.test(word)
  const first = words.findIndex(isText)
  let last = words.length - 1
  while (last > first && !isText(words[last])) last--
  return words.filter(
    (word, index) =>
      isText(word) || word === '-' || word === '&' || (index > first && index < last && OPERATOR.test(word) && word !== words[index + 1]),
  )
}

/** A row of code in a text about something else. The end of a verse can be a semicolon, so that alone is not enough. */
const CODE_ROW_IN_TEXT =
  /[{}]\s*;?\s*$|=>|\w\(.*\)\s*[;{:]\s*$|^\s*(?:import|const|let|var|def|function|return|#include|public|class)\b.*[({;='"<]|^\s*[\w.]+(?:\([^)]*\)|\[[^\]]*\])?\s*[-+]?=\s\S|^\s*[\])}]+[;,]?\s*$|^\s*(?:\$|npm|yarn|pip|git|cd|sudo)\s\S+/
const FENCE = /^\s*(?:```|~~~)/

/** The rows of code between the paragraphs of an article, and the marks around them. */
function findCode(rows: string[]): { code: Set<number>; fences: Set<number> } {
  const code = new Set<number>()
  const fences = new Set<number>()
  for (let start = 0; start < rows.length; start++) {
    if (!FENCE.test(rows[start])) continue
    const end = rows.findIndex((row, index) => index > start && FENCE.test(row))
    if (end < 0) break
    fences.add(start).add(end)
    for (let at = start + 1; at < end; at++) code.add(at)
    start = end
  }
  for (let start = 0; start < rows.length; start++) {
    if (code.has(start) || !CODE_ROW_IN_TEXT.test(rows[start])) continue
    let end = start
    // One row without a sign of code can be between two others.
    for (let at = start; at < rows.length && at <= end + 2; at++) if (CODE_ROW_IN_TEXT.test(rows[at])) end = at
    if (end - start >= 2) for (let at = start; at <= end; at++) code.add(at)
    start = end
  }
  return { code, fences }
}

const looksLikeCode = (rows: string[]) => rows.length > 1 && rows.filter((row) => CODE_ROW.test(row)).length / rows.length >= 0.4

/** In subtitles. */
const TIME_ROW = /-->|^\s*\(?\d{1,2}:\d{2}(:\d{2})?\)?\s*$/

/** The English before the first Chinese of a row, and all from there on. */
const ENGLISH_FIRST = new RegExp(`^[\\s${CJK_MARKS}"'(\\[]*(?:\\d{1,2}[.)、]\\s*)?([^${CJK}]*)([${CJK}].*)$`)
const ENGLISH_WORD = /[a-z][a-z'’-]*/gi
/** After a name without a space, one of these goes on with a sentence. The Chinese of a word list begins otherwise. */
const SENTENCE_WORD = /^[的是在和与将让把被也都已不会能可有为从对向到给]/

/**
 * Whether a row is Chinese, also with some English words in it. What is left of it without the Chinese makes no sense.
 * In "Time flies. 光阴似箭。" and "umbrella n. 雨伞" the Chinese explains the English, which stays.
 */
export function isChineseRow(text: string): boolean {
  // "n. 雨伞" explains the word above, and "(wǒ ài nǐ)" is not English.
  const row = text
    .replace(PINYIN, '')
    .replace(LINK, '')
    .replace(/^\s*(?:(?:n|vt?|vi|adj|adv|prep|conj|pron|int|num|art|phr)\.\s*[&/，,]?\s*)+/i, '')
  const count = countMatches(row, CJK_LETTER)
  if (count === 0 || count < countMatches(row, ENGLISH_WORD) * 2) return false
  if (CJK_START.test(row)) return true

  // A Chinese sentence can begin with a name: "NASA的任务…", "React 让你…", "Tom：你好吗？"
  const [, start = '', rest = ''] = row.match(ENGLISH_FIRST) ?? []
  const name = start.replace(/[\s:：“”"'《》<>（）()]+$/, '').replace(/^(?:Mr|Mrs|Ms|Dr)\.\s+/, '')
  const words = toWords(name)
  if (words.length === 0 || words.length > 4 || /[.!?,;，；]$/.test(name) || /[.!?;]\s/.test(name)) return false
  const isName = words.every((word) => /[A-Z\d]/.test(word))
  const isSentence = /[。！？!?…][”’」』"')）\]]*\s*$/.test(rest)
  if (/[a-z\d%]$/i.test(start))
    return isSentence ? isName || count >= 6 : /[A-Z]/.test(name) && count >= 4 && SENTENCE_WORD.test(rest) && !/[；;]/.test(rest)
  // "Never Give Up 永远不要放弃！" has more words than most names.
  return isSentence && isName && words.length <= 2 && (count >= 6 || /[:：]\s*$/.test(start))
}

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
    count(TIME_ROW.test(row) ? 'times' : 'bullets')
    return ''
  }
  if (/^\s*\[(?!\d+\])[^\]]*\]\s*$/.test(row) && !isCode) {
    count('footnotes')
    return ''
  }
  take(/\[\d{1,2}:\d{2}(?:[.:]\d+)?\]|^\s*\d{1,2}:\d{2}(?::\d{2})?\s+(?=[A-Za-z"'“])/g, 'times')

  if (!isCode) {
    take(PHONETICS, 'symbols')
    // The blanks of an exercise, with or without a number.
    take(/_{2,}(?:\s*\d+\s*_{2,})?/g, 'symbols')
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
    take(/\[(?:\d+(?:\s*[,–-]\s*\d+)*|[a-z]|citation needed|note \d+)\]/gi, 'footnotes', '')
    row = row.replace(TAG, ' ').replace(/(^|\s)-{2,}(?=\s)/g, '$1-')
  }
  const isChinese = isChineseRow(row)
  if (CJK_LETTER_ONCE.test(row))
    row = row.replace(WORD_CLASS, (match: string, at: number) =>
      // "An eye for art. 艺术眼光" is a sentence. In a word list, only the word itself is before it.
      match === 'art.' && toWords(row.slice(0, at)).length > 1 ? match : ' ',
    )
  // "Read more at" says nothing without the link.
  const isBeforeLink = !isCode && new RegExp(`${LINK.source}\\W*$`, 'i').test(row)
  if (!isCode) take(LINK, 'links')
  if (isBeforeLink && !/[.!?]["')]*\s*$/.test(row.replace(CJK_RUN, ' ')) && countMatches(row, /[a-z]+/gi) <= 4) return ''
  if (countMatches(row.replace(EMAIL, ' '), /[a-z]+/gi) < MIN_WORDS_AROUND_EMAIL) take(EMAIL, 'links')

  if (CJK_LETTER_ONCE.test(row)) {
    count('chinese')
    // Without the rest, a few English words of a Chinese sentence make no sense.
    if (isChinese) return ''
    // The English punctuation beside it can belong to the whole sentence.
    row = row.replace(PINYIN, ' ').replace(CJK_RUN, ' ').replace(/"\s*"/g, ' ')
  }
  row = row.replace(/\s*[—–―⸺]+\s*/g, (dash, at: number) =>
    /\d/.test(row[at - 1] ?? '') && /\d/.test(row[at + dash.length] ?? '') ? '-' : ' - ',
  )
  row = toPlain(row)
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
      // What is left when the text in brackets is gone, but not the "read()" of a program.
      .replace(/(\w?)\(([,;.\s]*)\)/g, (brackets, before: string, rest: string) => (before && !rest ? brackets : `${before} `))
      .replace(/\[\s*\]/g, ' ')
      .replace(/\s+([,.;:!?)\]])(?=[\s,.;:!?)]|$)/g, '$1')
      .replace(/([([])\s+(?=\S)/g, '$1')
      .replace(/([.!?]["')]*\s+)\|\s+/g, '$1')
      // The other options of a question in the same row.
      .replace(/([.?!]\s)[B-G]\)\s/g, '$1')
      .replace(/([,;:])[,;]+/g, '$1')
      .replace(/^\s*[,;:!?]+/, '')
      // A missing space after a sentence or a comma.
      .replace(/([a-z]{2}[.!?])(?=[A-Z][a-z])/g, '$1 ')
      .replace(/([a-z],)(?=[a-z])/gi, '$1 ')
  }
  // As long as this, it is a key or a number, not a word.
  if (!isCode) take(/\S{41,}/g, 'symbols')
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

const FUNCTION_WORD =
  /^(?:the|an?|to|of|and|or|but|in|on|at|for|with|is|are|was|were|be|been|it|its|it's|i|i'm|you|your|you're|he|she|we|we're|they|this|that|my|me|do|don't|does|did|have|has|had|not|so|as|if|by|from|will|can|just|all|what|how|there|going|gonna)$/i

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
      const words = toWords(block.join(' '))
      const isBare =
        !/[.!?]/.test(block.join('')) &&
        upperCount <= block.length * 0.2 &&
        block.length >= 4 &&
        // A list of words has almost none of these.
        words.filter((word) => FUNCTION_WORD.test(word)).length >= words.length * 0.3
      return isBare && getMedian(block.map((row) => toWords(row).length)) <= 3 ? [block.join(' ')] : block
    })
}

/** In subtitles, a sentence often goes on in the next one. Some have no full stops at all, but a capital letter at the start. */
function joinSubtitles(rows: string[]): string[] {
  const hasStops = rows.filter((row) => /[.!?]["')]*$/.test(row)).length >= rows.length / 3
  if (hasStops) return [rows.join(' ')]
  const sentences: string[] = []
  rows.forEach((row, index) => {
    const isNew = index === 0 || (/^\W*(?!I\b)[A-Z]/.test(row) && !/,$/.test(rows[index - 1]))
    if (isNew) sentences.push(row)
    else sentences[sentences.length - 1] += ` ${row}`
  })
  return sentences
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

/** Of the second sentence in a row. */
const SENTENCE_START = /[.!?]["')]*\s+["'(]*[A-Z]/

const JOINTS = /^(?:and|but|or|so|because|which|who|that|when|while|where|if|then|to|with|from|for|as|after|before)$/i

/** A sign at the start of a part goes to the part before, because the typing begins with a word. */
function keepSigns(parts: string[][]): string[][] {
  parts.forEach((words, index) => {
    while (index > 0 && words.length > 1 && words[0] !== '-' && OPERATOR.test(words[0])) parts[index - 1].push(words.shift() as string)
  })
  return parts
}

/** Parts a long sentence at its punctuation or before a conjunction, and anywhere if it has neither. */
function splitLong(words: string[]): string[][] {
  const parts: string[][] = []
  let lastMark = words.length - 1
  while (lastMark >= 0 && !/[.!?,;:]["')]*$/.test(words[lastMark])) lastMark--

  for (let start = 0; ; ) {
    const length = words.length - start
    const max = lastMark >= start ? MAX_WORDS : MAX_BARE_WORDS
    if (length <= max) return keepSigns([...parts, words.slice(start)])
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

/** The sentences of a row, each as its words. They can be too long to type at once. */
function toSentences(row: string): string[][] {
  const sentences: string[][] = [[]]
  const words = toTypedWords(row)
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
  return merged
}

/** Nothing to type is at the start, because the caret would stand behind it. */
const toLine = (words: string[]) =>
  words
    .slice(Math.max(0, words.findIndex(hasLetter)))
    .join(' ')
    .replace(/(?: -)+$/g, '')

export function cleanText(input: string): CleanText {
  const removed: CleanText['removed'] = {}
  // Without the characters that nobody sees. One of them holds emoji together.
  let source = input.replace(/\r\n?|\u2028|\u2029|\f/g, '\n').replace(/\u200b|\u200c|\u2060|\ufeff|\u00ad/g, '')
  const isCut = source.length > MAX_LENGTH
  if (isCut) source = source.slice(0, MAX_LENGTH).replace(/\S*$/, '')

  const rawRows = source.split('\n')
  const filledRows = rawRows.filter((row) => row.trim())
  const isCode = looksLikeCode(filledRows)
  const isSubtitle = rawRows.filter((row) => TIME_ROW.test(row)).length >= Math.max(2, filledRows.length * 0.2)
  const { code, fences } = isCode ? { code: new Set<number>(), fences: new Set<number>() } : findCode(rawRows)
  const clean = (raw: string, isCode: boolean) =>
    toChunks(raw.replace(/[\x21-\x7e]{300,}/g, ' ').replace(/\s{2,}/g, ' '))
      .map((chunk) => cleanRow(chunk, removed, isCode))
      .filter(Boolean)
      .join(' ')
  const sections: { isCode: boolean; rows: string[] }[] = []
  rawRows.forEach((raw, index) => {
    if (fences.has(index)) return
    const isCodeRow = isCode || code.has(index)
    const last = sections[sections.length - 1]
    const section = last?.isCode === isCodeRow ? last : { isCode: isCodeRow, rows: [] }
    if (section !== last) sections.push(section)
    const row = clean(raw, isCodeRow)
    // The Chinese below a paragraph parts it from the next one, but the lines of a song belong together.
    const above = section.rows[section.rows.length - 1] ?? ''
    if (row || !raw.trim() || (isChineseRow(raw) && SENTENCE_START.test(above))) section.rows.push(row)
  })

  let paragraph = 0
  const lines = sections.flatMap(({ isCode, rows }) => {
    const typedRows = rows.filter(Boolean)
    const blocks = isCode ? [typedRows] : isSubtitle ? [joinSubtitles(typedRows)] : joinRows(rows)
    return blocks.flatMap((block) => {
      const texts = block
        .flatMap((row) => (isCode ? splitLong(toWords(row)) : toSentences(row).flatMap(splitLong)).map(toLine))
        .filter((text) => /[a-z]/i.test(text))
      if (texts.length > 0) paragraph++
      return texts.map((text) => ({ text, paragraph: paragraph - 1 }))
    })
  })
  return { lines, removed, isCode, isCut }
}

/** What the typing cannot have. The editor strikes it out, because it is gone in the practice. */
export const UNTYPED = new RegExp(
  `[${CJK}\\u3000-\\u303f]+|(?:\\p{Extended_Pictographic}|[\\p{Regional_Indicator}\\p{Emoji_Modifier}\\ufe0f\\u200d])+|[^\\p{Script=Latin}\\p{M}\\p{P}\\p{S}\\p{N}\\s]+`,
  'gu',
)

/** What is typed for a character, or nothing when no key fits. */
const toKeyboard = (text: string) =>
  toPlain(text.replace(/\s*[—–―⸺]+\s*/g, ' - ')).replace(/[^\x20-\x7e]/g, (character) =>
    /^[a-z][\u0300-\u036f]*$/i.test(character.normalize('NFD')) ? character : ' ',
  )

/** A row that the user has seen and maybe changed. It keeps its words, only what cannot be typed goes. */
export function cleanEditedRow(row: string, isTypedByHand = false): string[] {
  const words = toWords(toKeyboard(row.replace(UNTYPED, ' ')))
  if (!words.some((word) => /[a-z]/i.test(word))) return []
  // Nobody parts the sentences while writing. In a pasted text, the user has seen the rows.
  const sentences = isTypedByHand || words.length > MAX_EDITED_WORDS ? toSentences(words.join(' ')).flatMap(splitLong) : [words]
  return sentences.map(toLine).filter(Boolean)
}

/** A row of the user can be a bit longer than one that is parted here. */
const MAX_EDITED_WORDS = 40
