import type { LibraryArticle } from '@/resources/articles'

/** The words of an article beyond the basic ones: as it is written, and the word that it is a form of. See scripts/articleWords.js. */
export type ArticleWords = [text: string, word?: string][]

export type ArticlePick = { id: string; words: string[] }

/** With fewer practiced words, the article has little to do with the practice. */
export const MIN_PRACTICED = 3
const MAX_PICKS = 3

/**
 * The articles with the most words that the user has practiced, best first. An article with as many of them, but fewer
 * other words, comes first. There is one of each kind at most, so that there is something to choose from.
 */
export function pickArticles(
  articles: Pick<LibraryArticle, 'id' | 'kind'>[],
  wordsOf: Record<string, ArticleWords>,
  practiced: ReadonlySet<string>,
): ArticlePick[] {
  const ranked = articles
    .flatMap(({ id, kind }) => {
      const all = wordsOf[id] ?? []
      const words = all.filter((forms) => forms.some((form) => form && practiced.has(form))).map(([text]) => text)
      return words.length < MIN_PRACTICED ? [] : [{ id, kind, words, score: words.length ** 2 / all.length }]
    })
    .sort((a, b) => b.score - a.score)
  const kinds = new Set<string>()
  return ranked
    .filter(({ kind }) => !kinds.has(kind) && kinds.add(kind))
    .slice(0, MAX_PICKS)
    .map(({ id, words }) => ({ id, words }))
}
