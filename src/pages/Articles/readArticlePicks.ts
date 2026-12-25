import type { ArticlePick, ArticleWords } from './pickArticles'
import { MIN_PRACTICED, pickArticles } from './pickArticles'
import { libraryArticles } from '@/resources/articles'
import { readPracticedWords } from '@/utils/review'
import { fetchJson } from '@/utils/wordListFetcher'

/** The list does not wait longer. What comes later is there on the next visit, because it would move the rows. */
const MAX_WAIT = 500

let download: Promise<Record<string, ArticleWords>> | undefined

function loadArticleWords() {
  download ??= fetchJson<Record<string, ArticleWords>>(`/article-words/all.${ARTICLE_WORDS_VERSION}.json`).catch((error) => {
    download = undefined
    throw error
  })
  return download
}

async function findPicks(isTyped: (id: string) => boolean): Promise<ArticlePick[]> {
  const practiced = new Set(Array.from(await readPracticedWords('en'), (word) => word.toLowerCase()))
  // Nothing to download for a new user.
  if (practiced.size < MIN_PRACTICED) return []
  const words = await loadArticleWords()
  return pickArticles(
    libraryArticles.filter(({ id }) => !isTyped(id)),
    words,
    practiced,
  )
}

/** The articles to recommend, of those that the user has not typed yet. None when they are not found in time. */
export function readArticlePicks(isTyped: (id: string) => boolean): Promise<ArticlePick[]> {
  const picks = findPicks(isTyped).catch((error) => {
    console.error('Failed to find articles with practiced words:', error)
    return []
  })
  return Promise.race([picks, new Promise<ArticlePick[]>((resolve) => setTimeout(() => resolve([]), MAX_WAIT))])
}
