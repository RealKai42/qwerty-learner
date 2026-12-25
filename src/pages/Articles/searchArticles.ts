import { articleAuthorNames } from '@/resources/articleAuthors'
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

const isLatin = (text: string) => /^[a-z0-9 ]+$/.test(text)

/** Chinese has no spaces, so people type 马克吐温 as well as 马克·吐温. */
type Field = { text: string; compact: string; weight: number }
const toField = (source: string, weight: number): Field => {
  const text = simplify(source)
  return { text, compact: text.replace(/ /g, ''), weight }
}

/** A word of the query: Latin letters and Chinese are words of their own, as in 「python之禅」. */
export function getSearchWords(query: string): string[] {
  return simplify(query).match(/[a-z]+|[0-9]+|[^a-z0-9 ]+/g) ?? []
}

/** An English word is found from its start, so that `art` does not find `heart`. Chinese is found anywhere. */
function getWeight(fields: Field[], word: string): number {
  let best = 0
  for (const { text, compact, weight } of fields) {
    if (weight <= best) continue
    const isFound = isLatin(word) ? ` ${text}`.includes(` ${word}`) : compact.includes(word)
    if (isFound) best = weight
  }
  return best
}

/** How well the fields fit the query. 0 if a word of the query is in none of them. */
function getScore(fields: Field[], words: string[]): number {
  let score = 0
  for (const word of words) {
    const weight = getWeight(fields, word)
    if (weight === 0) return 0
    score += weight
  }
  return score
}

const KIND_NAMES: Record<LibraryArticle['kind'], string[]> = {
  fable: ['寓言', 'fables'],
  life: ['健康与生活', '生活', 'health life'],
  classic: ['名著选段', '名著', '小说', 'classics'],
  poem: ['诗', '诗歌', 'poems poetry'],
  speech: ['演讲', '演说', 'speeches'],
  tech: ['技术', '编程', '程序员', 'tech'],
  story: ['故事', '童话', 'stories'],
}
const LEVEL_NAMES = { 1: ['简单', '容易', 'easy'], 2: ['中等', 'medium'], 3: ['较难', '难', 'hard'] }

const libraryFields = new Map(
  libraryArticles.map(({ id, title, titleZh, about, author, kind, level, year }) => [
    id,
    [
      toField(titleZh, 5),
      toField(title, 5),
      toField(author, 4),
      ...(articleAuthorNames[author] ?? []).map((name) => toField(name, 4)),
      ...KIND_NAMES[kind].map((name) => toField(name, 3)),
      toField(about, 2),
      ...LEVEL_NAMES[level].map((name) => toField(name, 1)),
      ...(year ? [toField(String(year), 1)] : []),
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
