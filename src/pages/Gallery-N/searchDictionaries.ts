import { compareShelfOrder, getSearchName } from './shelves'
import english from '@/locales/en/dictionaries.json'
import { isDeletedDict } from '@/resources/customDictionaryIndex'
import { dictionaries, idDictionaryMap } from '@/resources/dictionary'
import { dictionaryAliases } from '@/resources/dictionaryAliases'
import type { Dictionary } from '@/typings'
import { isCustomDictId } from '@/utils/db/custom-dict-db'

/** Text without case, spaces and punctuation. `starts` marks where a word may start or end. */
type SearchText = { text: string; starts: boolean[] }
/** An alias matches from its start only, so that the 高考 in 美国高考 does not. */
type SearchField = SearchText & { weight: number; isAlias: boolean; isVolume?: boolean }
type IndexedDictionary = { dictionary: Dictionary; fields: SearchField[] }

const CHINESE_DIGITS = '零一二三四五六七八九'
/** Words that people add to the name of a book. A dictionary may lack them, and having them does not make it a better result. */
const FILLERS = new Set(['英语', '单词', '词汇', '词库', '词典', '词书', '课本', '教材', '的', '书', '词', '本', '版'])
/** 英语 can be left out for these only: who looks for 高级英语 does not want the advanced list of another language. */
const ENGLISH_CATEGORIES = new Set(['en', 'code'])

const NEW_EDITION = '（新教材）'

/** A name that has the words of the query in one piece comes before one that has them apart. */
const CUT_PENALTY = 1

function getKind(char: string): 'numeral' | 'digit' | 'latin' | 'chinese' | '' {
  if (CHINESE_DIGITS.includes(char)) return 'numeral'
  if (/\d/.test(char)) return 'digit'
  if (/[a-z+#]/.test(char)) return 'latin'
  return /[\p{L}\p{N}]/u.test(char) ? 'chinese' : ''
}

function toSearchText(source: string): SearchText {
  const starts: boolean[] = []
  let text = ''
  let lastKind = ''
  for (const char of source.normalize('NFKC').toLowerCase()) {
    const digit = CHINESE_DIGITS.indexOf(char)
    const kind = getKind(char)
    if (kind) {
      const added = digit >= 0 ? String(digit) : char
      text += added
      // Latin words and numbers match from their start, so 六级 is not in 四六级. Chinese has no spaces, so it matches anywhere.
      for (let i = 0; i < added.length; i++) starts.push(kind === 'chinese' || kind !== lastKind)
    }
    lastKind = kind
  }
  return { text, starts }
}

function createIndex(): IndexedDictionary[] {
  const englishTexts: Record<string, { name?: string; description?: string } | undefined> = english.dictionaries
  const englishTags: Record<string, string | undefined> = english.tags
  // Some dictionaries are listed under two categories.
  const ids = new Set<string>()
  const unique = dictionaries.filter(({ id }) => !ids.has(id) && ids.add(id))
  // An alias can belong to a hundred dictionaries.
  const aliases = dictionaryAliases.map(({ words, ...alias }) => ({ ...alias, texts: words.map(toSearchText) }))

  return unique.map((dictionary) => {
    const { id, name, description, category, tags } = dictionary
    const fields: SearchField[] = []
    const add = (source: string | undefined, weight: number, isVolume = false) => {
      if (!source) return
      // Some textbooks say 「七年级上」, and others 「七年级上册」. Each is found by both.
      const short = source.replace(/(年级[上下])册/g, '$1')
      new Set([source, short, short.replace(/年级[上下]/g, '$&册')]).forEach((text) =>
        fields.push({ ...toSearchText(text), weight, isAlias: false, isVolume }),
      )
    }

    add(name, 4)
    if (name.endsWith(NEW_EDITION)) {
      // The new edition of a textbook has the name of the old one too, 「译林版四年级下」, so that both match it as a whole.
      const oldName = name.slice(0, -NEW_EDITION.length)
      add(oldName, 4)
      add(oldName.replace(/([^版]) /, '$1版'), 4)
    }
    add(getSearchName(id), 4)
    add(englishTexts[id]?.name, 4)
    // 「三年级起点七年级上」 is a book for grade 7.
    add(description.replace('三年级起点', '三起点'), 2, /年级[上下]册$/.test(description))
    add(englishTexts[id]?.description, 2)
    add(category, 1)
    tags.forEach((tag) => {
      add(tag, 3)
      add(englishTags[tag], 3)
    })
    aliases.forEach(({ texts, ids, tags: aliasTags, categories, text, wasName, wasDescription }) => {
      const position = ids?.indexOf(id) ?? -1
      const isMatch = aliasTags?.some((tag) => tags.includes(tag)) || categories?.includes(category) || text?.test(`${name} ${description}`)
      if (position < 0 && !isMatch) return
      const weight = position < 0 ? 3.9 : 4 - position / 1000
      // People still search for the name or the description a dictionary had, so they count as such, a little after those of today.
      const formerWeight = wasName ? 3.5 : wasDescription ? 1.8 : undefined
      texts.forEach((text) => fields.push({ ...text, weight: formerWeight ?? weight, isAlias: !formerWeight }))
    })
    return { dictionary, fields }
  })
}

/** The dictionaries of the user, who may change them at any time. There are only a few. */
const indexOwn = (): IndexedDictionary[] =>
  Object.values(idDictionaryMap)
    .filter(({ id }) => isCustomDictId(id) && !isDeletedDict(id))
    .map((dictionary) => ({ dictionary, fields: [{ ...toSearchText(dictionary.name), weight: 4, isAlias: false }] }))

let index: IndexedDictionary[] | undefined

/** Takes a moment, which the first letter of a search would have to wait for. */
export function prepareSearch() {
  index ??= createIndex()
}

function scorePiece(piece: string, fields: SearchField[], isWholeWordOfQuery: boolean): number {
  const isSingleDigit = /^\d$/.test(piece)
  let best = 0
  fields.forEach(({ text, starts, weight, isAlias, isVolume }) => {
    for (let at = text.indexOf(piece); at >= 0; at = text.indexOf(piece, at + 1)) {
      const end = at + piece.length
      const isWholeWord = end === text.length || starts[end]
      // The 2 in 「新概念 2」 is not the start of 2024.
      if (!starts[at] || (isAlias && at > 0) || (isSingleDigit && !isWholeWord)) continue
      // The old edition of a textbook says only 「人教版四年级上册」, and the new one adds since when it is used. That makes it no worse.
      const isWholeName = isWholeWordOfQuery && !isVolume && piece === text
      best = Math.max(best, weight + (isWholeWord ? 0.5 : 0) + (isWholeName ? 2 : 0))
    }
  })
  return best
}

/** Score a word of the query, or return null. 「考研红宝书」 matches as 考研 and 红宝书. */
function scoreWord(
  { text, starts }: SearchText,
  fields: SearchField[],
  isOnlyWord: boolean,
  isEnglish: boolean,
): { score: number; isFiller: boolean } | null {
  type Score = { score: number; isFiller: boolean }
  const known = new Map<number, Score | null>()
  const isFiller = (piece: string) => FILLERS.has(piece) && (isEnglish || piece !== '英语')

  /** The best way to cut the rest of the word: 「人教版三年级」 is in the description in one piece, but 人教版 and 三年级 in the name say more. */
  const scoreFrom = (from: number): Score | null => {
    if (from === text.length) return { score: 0, isFiller: true }
    const before = known.get(from)
    if (before !== undefined) return before
    let best: Score | null = null
    for (let end = text.length; end > from; end--) {
      if (end < text.length && !starts[end]) continue
      const piece = text.slice(from, end)
      const isWholeWord = piece.length === text.length
      // One character says too little on its own, unless it is all there is, or a number at the end, as in 「新概念 2」.
      const isMeaningful = piece.length > 1 || isWholeWord || (/\d/.test(piece) && end === text.length)
      const score = isMeaningful ? scorePiece(piece, fields, isWholeWord) : 0
      if (!score && !isFiller(piece)) continue
      const rest = scoreFrom(end)
      if (!rest) continue
      const total =
        (isFiller(piece) && !(isWholeWord && isOnlyWord) ? 0 : score * piece.length) + rest.score - (end < text.length ? CUT_PENALTY : 0)
      if (!best || total > best.score) best = { score: total, isFiller: !score && rest.isFiller }
    }
    known.set(from, best)
    return best
  }

  const result = scoreFrom(0)
  return result && { ...result, score: result.score / text.length }
}

function splitQuery(query: string): SearchText[] {
  return query
    .split(/\s+/)
    .map(toSearchText)
    .filter(({ text }) => text)
}

/** Whether there is something to search for, and not only spaces or punctuation. */
export function hasSearchText(query: string): boolean {
  return splitQuery(query).length > 0
}

/** The dictionaries of every language that match each word of the query, best first. */
export function searchDictionaries(query: string): Dictionary[] {
  const words = splitQuery(query)
  if (words.length === 0) return []
  index ??= createIndex()

  return [...index, ...indexOwn()]
    .map(({ dictionary, fields }) => {
      const isEnglish = ENGLISH_CATEGORIES.has(dictionary.languageCategory) || isCustomDictId(dictionary.id)
      const scores = words.map((word) => scoreWord(word, fields, words.length === 1, isEnglish))
      const isMatch = scores.every(Boolean) && scores.some((score) => !score?.isFiller)
      return { dictionary, isMatch, score: scores.reduce((sum, score) => sum + (score?.score ?? 0), 0) }
    })
    .filter(({ isMatch }) => isMatch)
    .sort((a, b) => b.score - a.score || compareShelfOrder(a.dictionary.id, b.dictionary.id))
    .map(({ dictionary }) => dictionary)
}

/** Known names inside a query without results, such as 雅思 in 「剑桥雅思真题 19」. */
export function findKnownNames(query: string): string[] {
  const { text } = toSearchText(query)
  const names = dictionaryAliases
    .flatMap(({ words, wasName, wasDescription }) => (wasName || wasDescription ? [] : words))
    .map((name) => ({ name, text: toSearchText(name).text }))
    .filter((name) => text.includes(name.text))
    .sort((a, b) => b.text.length - a.text.length)
  return names
    .filter((name, position) => !names.slice(0, position).some((longer) => longer.text.includes(name.text)))
    .slice(0, 4)
    .map(({ name }) => name)
}
