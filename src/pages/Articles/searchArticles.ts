import { articleAuthorNames, articleWords } from '@/resources/articleAuthors'
import type { LibraryArticle } from '@/resources/articles'
import { libraryArticles } from '@/resources/articles'

/** Without case and accents. What is no letter and no number becomes a space. */
const simplify = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** People type 简单的故事 as well as 简单故事, and 马克吐温 as well as 马克·吐温. */
const toChinese = (text: string) => text.replace(/[ 的]/g, '')
/** Every article is English, so these words of a query say nothing: 「英文诗」 is a search for poems. */
const withoutFillers = (text: string) => text.replace(/英文|英语/g, '') || text

type Field = { words: string[]; chinese: string; weight: number }
const toField = (source: string, weight: number): Field => {
  const text = simplify(source)
  return { words: text.split(' '), chinese: toChinese(text), weight }
}

type QueryWord = { text: string; kind: 'latin' | 'number' | 'chinese' }

/** The words of the query: Latin letters, numbers and Chinese are words of their own, as in 「python之禅」 and `pep8`. */
export function getSearchWords(query: string): QueryWord[] {
  return (simplify(query).match(/[a-z]+|[0-9]+|[^a-z0-9 ]+/g) ?? []).flatMap((word): QueryWord[] => {
    if (/[a-z]/.test(word)) return [{ text: word, kind: 'latin' }]
    if (/[0-9]/.test(word)) return [{ text: word, kind: 'number' }]
    const text = withoutFillers(toChinese(word))
    return text ? [{ text, kind: 'chinese' }] : []
  })
}

/** Shorter beginnings of English words find too much: `cl` is no search for the classics. */
const MIN_BEGINNING = 3

/**
 * An English word is found from the start of a word, so that `art` does not find `heart`, and may go on into the
 * next word, as `ohenry` does. A number is found as a whole: 18 is not the year 1894.
 */
function hasLatin(words: string[], { text, kind }: QueryWord): boolean {
  return words.some((word, index) => {
    if (word === text) return true
    if (kind === 'number' || text.length < MIN_BEGINNING) return false
    if (word.startsWith(text)) return true
    return text.startsWith(word) && words.slice(index).join('').startsWith(text)
  })
}

/** The best weight of a field that has the piece of Chinese, or that is the piece. */
function getChineseWeight(fields: Field[], piece: string, isWhole = false): number {
  let best = 0
  for (const { chinese, weight } of fields) if (weight > best && (isWhole ? chinese === piece : chinese.includes(piece))) best = weight
  return best
}

/**
 * A piece of a Chinese word that is cut is at least this long. One character would be found almost everywhere, so it
 * is a piece only where it is a whole name: 诗, 短, 长 and 难 in 「短诗」 and 「简单的诗」.
 */
const MIN_PIECE = 2
/** A name that has the word in one piece comes before the articles that have its pieces in several places. */
const CUT_PENALTY = 0.5

/**
 * Chinese has no spaces: 「王尔德童话」 is the author and the sort of text. When the fields do not have the word in
 * one piece, it is cut where every piece is found. The weight is that of the weakest piece.
 */
function getCutWeight(fields: Field[], word: string): number {
  const whole = getChineseWeight(fields, word)
  if (whole > 0 || word.length < 2) return whole
  // best[i] is the weight of the best way to cut the first i characters.
  const best = [Infinity, ...Array<number>(word.length).fill(0)]
  for (let end = 1; end <= word.length; end++) {
    for (let start = 0; start < end; start++) {
      if (best[start] === 0) continue
      const weight = getChineseWeight(fields, word.slice(start, end), end - start < MIN_PIECE)
      if (weight > 0) best[end] = Math.max(best[end], Math.min(best[start], weight))
    }
  }
  return best[word.length] > 0 ? best[word.length] - CUT_PENALTY : 0
}

/** How well the fields fit the query. 0 if a word of the query is in none of them. */
function getScore(fields: Field[], words: QueryWord[]): number {
  let score = 0
  for (const word of words) {
    let weight = 0
    if (word.kind === 'chinese') weight = getCutWeight(fields, word.text)
    else for (const field of fields) if (field.weight > weight && hasLatin(field.words, word)) weight = field.weight
    if (weight === 0) return 0
    score += weight
  }
  return score
}

const KIND_NAMES: Record<LibraryArticle['kind'], string[]> = {
  fable: ['寓言', 'fable', 'fables'],
  life: ['健康与生活', '生活', '健康', '习惯', 'health', 'life'],
  classic: ['名著选段', '名著', '经典', '小说', '文学', 'classic', 'classics', 'novel'],
  poem: ['诗', '诗歌', 'poem', 'poems', 'poetry'],
  speech: ['演讲', '演说', 'speech', 'speeches'],
  tech: ['技术', '编程', '程序员', '代码', '软件', 'tech', 'technology', 'programming'],
  story: ['故事', '儿童', 'story', 'stories'],
  nonfiction: ['纪实', '非虚构', '传记', '回忆录', '自传', 'nonfiction', 'memoir'],
  science: ['科普', '科学', '物理', '自然', 'science', 'physics'],
}
const CHINESE_CLASSIC_NAMES = {
  poem: ['古诗', '诗词', '古诗词', '中国古诗', '国学'],
  text: ['中国古文', '古文', '文言文', '国学', '课文'],
}
/** The Chinese texts of the last century. They have a year, which the classics do not have. */
const MODERN_CHINESE_NAMES = {
  poem: ['中国现代诗', '新诗', '课文'],
  text: ['中国现代文', '散文', '课文'],
}
const LEVEL_NAMES = {
  1: ['简单', '容易', '入门', '初级', 'easy'],
  2: ['中等', '中级', 'medium'],
  3: ['较难', '困难', '高级', '难', 'hard'],
}
/** Up to this many words, an article is short. */
const SHORT = 150
const LONG = 350

const libraryFields = new Map(
  libraryArticles.map(({ id, title, titleZh, about, author, authorZh, kind, level, year, wordCount, license }) => [
    id,
    [
      toField(titleZh, 5),
      toField(title, 5),
      toField(author, 4),
      // Whoever looks for 古文 or 唐诗 means these.
      ...(authorZh
        ? [authorZh, ...(year ? MODERN_CHINESE_NAMES : CHINESE_CLASSIC_NAMES)[kind === 'poem' ? 'poem' : 'text']].map((name) =>
            toField(name, 4),
          )
        : []),
      ...(articleAuthorNames[author] ?? []).map((name) => toField(name, 4)),
      ...(articleWords[id] ?? []).map((name) => toField(name, 4)),
      ...KIND_NAMES[kind].map((name) => toField(name, 3)),
      toField(about, 2),
      ...LEVEL_NAMES[level].map((name) => toField(name, 1)),
      ...(wordCount <= SHORT ? ['短文', '短篇', '短', 'short'] : wordCount >= LONG ? ['长文', '长篇', '长', 'long'] : []).map((name) =>
        toField(name, 1),
      ),
      ...(year ? [toField(String(year), 1)] : []),
      // The page of the article shows it.
      ...(license ? [toField(license, 1)] : []),
    ],
  ]),
)

/** The articles of the library that have every word of the query, the best first. Equal ones keep the order of the list. */
export function searchLibrary(query: string): LibraryArticle[] {
  const words = getSearchWords(query)
  if (words.length === 0) return []
  return libraryArticles
    .map((article, index) => ({ article, index, score: getScore(libraryFields.get(article.id) ?? [], words) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ article }) => article)
}

/** Whether a pasted article has every word of the query in its name. */
export function isNameFound(name: string, query: string): boolean {
  const words = getSearchWords(query)
  return words.length > 0 && getScore([toField(name, 1)], words) > 0
}
