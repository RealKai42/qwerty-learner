import { isPageRow } from './pageRows'
import { resolve } from './resolve'
import type { WordIndex } from './wordIndex'

/** Where a word is written. */
export type Place = {
  /** The number of the sentence. */
  line: number
  at: number
  text: string
}
export type Token = Place & {
  /** `unknown`: no dictionary has it. `skip`: a sign, or a part of the code. */
  kind: 'word' | 'unknown' | 'name' | 'skip'
  /** What the word is known by. A name or a sign has none. */
  key?: string
}
export type Item = {
  key: string
  /** -1 for a word that no dictionary has. */
  level: number
  places: Place[]
  /** Only in the rows about the author and the date, so it is no word to learn, unless the user wants it. */
  isAside: boolean
}
export type Analysis = {
  /** For each sentence. */
  tokens: Token[][]
  items: ReadonlyMap<string, Item>
}

export type TextLine = { text: string; paragraph: number; /** The row as it was, when it is code. */ code?: string }

const VOWEL = /[aeiouy]/
const WORD = /[A-Za-z\u00c0-\u024f]+(?:['’-][A-Za-z\u00c0-\u024f]+)*/g
/** In a text with code, these are its words and not English ones. */
const TYPES = new Set(
  'bool char int str len mut fn struct enum vec const var func impl src std args argv stdin stdout num ptr ref'.split(' '),
)
const MAX_ACRONYM_LENGTH = 6
/** First names that are words too. With a small letter anywhere in the text, they are not names. */
const FIRST_NAMES = new Set(
  (
    'amber april art basil bill bob brandy buck candy carter chase chuck clay cliff colt cooper crystal daisy dale dawn dean dick drew ' +
    'duke earl eve faith frank gene ginger glen grace grant harmony harry hazel heather henry herb holly hope hunter iris ivy jack jade ' +
    'jasmine jerry jimmy josh lance lily mark mason max melody miles nick olive opal parker pat patience pearl penny peter pierce ' +
    'poppy prudence ray robin rocky rose ruby rusty sandy stew tom tucker victor viola violet wade'
  ).split(' '),
)

type Written = Place & {
  lower: string
  /** Every word has a capital letter here, so it says nothing. */
  isStart: boolean
  isInTitle: boolean
  /** A line with nothing but the names of people. */
  isInNames: boolean
  /** The whole line has capital letters. */
  isLoud: boolean
  /** After the first letter of another name, as in "O. Henry". */
  isAfterInitial: boolean
  /** In a row about the author or the date. */
  isAside: boolean
}

function readWords(lines: TextLine[]): Written[] {
  return lines.flatMap(({ text: line, code }, number) => {
    if (code !== undefined) return []
    const isAside = isPageRow(line)
    const matches = Array.from(line.matchAll(WORD))
    const capitalCount = matches.filter(([text]) => /^[A-Z]/.test(text)).length
    const isInTitle = matches.length > 1 && capitalCount / matches.length > 0.6
    const isInNames =
      isAside || (isInTitle && ((line.match(/,/g) ?? []).length >= 2 || (line.match(/(^|\s)\d(?=\s|$)/g) ?? []).length >= 3))
    const isLoud = line === line.toUpperCase() && matches.length > 2
    return matches.map((match, index) => {
      const at = match.index ?? 0
      const [text] = match
      const before = line.slice(0, at).replace(/\b(Mr|Mrs|Ms|Dr|St|Prof|vs|etc|e\.g|i\.e)\./g, '$1')
      const isAfterEnd = /[.!?:]["')\]]*\s+["'([]*$/.test(before) || /["([]$/.test(before)
      return {
        ...{ line: number, at, text, lower: text.toLowerCase(), isInTitle, isInNames, isLoud, isAside },
        isAfterInitial: /(^|[^A-Za-z'’])[A-HJ-Z]\. ?$/.test(line.slice(0, at)),
        isStart: index === 0 || isAfterEnd || isInTitle || isLoud,
      }
    })
  })
}

/** Finds the words of a text and how difficult each is. Names, abbreviations and code are left out. */
export function analyse(index: WordIndex, lines: TextLine[]): Analysis {
  const inCode = new Set(lines.flatMap(({ code }) => code?.toLowerCase().match(/[a-z]+/g) ?? []))
  const words = readWords(lines)

  const small = new Set<string>()
  const capitals = new Map<string, number>()
  const capitalsInside = new Set<string>()
  words.forEach(({ text, lower, isStart, isInTitle, isAside }) => {
    if (isAside) return
    if (text === lower) return small.add(lower)
    if (!isInTitle) capitals.set(lower, (capitals.get(lower) ?? 0) + 1)
    if (!isStart) capitalsInside.add(lower)
  })

  const tokens: Token[][] = lines.map(() => [])
  const items = new Map<string, Item>()
  words.forEach((word) => {
    const { line, at, text, isAside } = word
    const { kind, key, level = -1 } = classify(word)
    tokens[line].push({ line, at, text, kind, key })
    if (key === undefined) return
    const item = items.get(key) ?? { key, level, places: [], isAside }
    item.level = Math.min(item.level, level)
    item.places.push({ line, at, text })
    item.isAside &&= isAside
    items.set(key, item)
  })
  return { tokens, items }

  function classify({ text, lower, isStart, isInTitle, isInNames, isLoud, isAfterInitial }: Written): {
    kind: Token['kind']
    key?: string
    level?: number
  } {
    if (lower === 'al' || (lower.length === 1 && lower !== 'a' && lower !== 'i') || !VOWEL.test(lower)) return { kind: 'skip' }
    const isSmallElsewhere = small.has(lower)
    const own = index.find(lower)
    const isMixed = /[a-z][A-Z]/.test(text)
    const isAlwaysCapital = /^[A-Z]/.test(text) && !isSmallElsewhere
    const isOftenCapital = (capitals.get(lower) ?? 0) > 1 && !!own?.isNoun && !own.isParticle
    const isLikeName = !isSmallElsewhere && (capitalsInside.has(lower) || isOftenCapital)
    const resolved = resolve(index, text)
    const isAcronym =
      /^[A-Z][A-Z0-9]+s?$/.test(text) && text.length <= MAX_ACRONYM_LENGTH && !(isStart && isSmallElsewhere) && !(isLoud && resolved)
    const isName =
      isAcronym ||
      isMixed ||
      (isAlwaysCapital &&
        (isInNames ||
          isAfterInitial ||
          FIRST_NAMES.has(lower) ||
          lower.length < 3 ||
          (isInTitle && !isLoud && !!resolved && resolved.key !== lower && resolved.level > 2 && !/(ed|ing)$/.test(lower)) ||
          !resolved ||
          !!index.find(resolved.key)?.isName)) ||
      (isLikeName && !(resolved && resolved.level <= 1))
    if (isName) return { kind: 'name' }

    const isShort = lower.length < 3
    const isOfCode = (inCode.size > 0 && TYPES.has(lower)) || (inCode.has(lower) && lower.length < 6 && (!resolved || resolved.level >= 3))
    if (isOfCode || (isShort && (!resolved || resolved.level > 1))) return { kind: 'skip' }
    return resolved ? { kind: 'word', ...resolved } : { kind: 'unknown', key: lower }
  }
}

const TECH_WORDS =
  /\b(software|compiler|source code|codebase|server|api|apis|database|runtime|programming|programmers?|developers?|algorithm|javascript|python|github|git|open source|microservices?|kubernetes|repository|variables?|neural|bug)\b/g

/** A text about programming. Its words have other meanings. */
export function isTechText(lines: TextLine[]): boolean {
  if (lines.filter(({ code }) => code !== undefined).length > 1) return true
  const text = lines
    .map(({ text }) => text)
    .join(' ')
    .toLowerCase()
  return new Set(text.match(TECH_WORDS)).size >= 3
}
