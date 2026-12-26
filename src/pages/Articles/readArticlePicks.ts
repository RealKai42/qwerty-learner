import type { ArticlePick, ArticleWords } from './pickArticles'
import { MIN_PRACTICED, pickArticles } from './pickArticles'
import { libraryArticles } from '@/resources/articles'
import { readPracticedWords } from '@/utils/review'
import { fetchJson } from '@/utils/wordListFetcher'

const MAX_PICKS = 3
/** The list does not wait longer, in milliseconds. What comes later would move the rows, so it is for the next visit. */
const MAX_WAIT = 500
/** The same, when there are the picks of an earlier visit to show. */
const MAX_WAIT_WITH_SAVED = 150
/** The picks of the last visit. With many records, reading them all takes longer than the list waits. */
const STORAGE_KEY = 'articlePicks'

let download: Promise<Record<string, ArticleWords>> | undefined

function loadArticleWords() {
  download ??= fetchJson<Record<string, ArticleWords>>(`/article-words/all.${ARTICLE_WORDS_VERSION}.json`).catch((error) => {
    download = undefined
    throw error
  })
  return download
}

function readSavedPicks(): ArticlePick[] {
  try {
    const saved: ArticlePick[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return saved.filter(({ id, words }) => typeof id === 'string' && words.every((word) => typeof word === 'string'))
  } catch {
    return []
  }
}

function savePicks(picks: ArticlePick[]) {
  try {
    if (picks.length > 0) localStorage.setItem(STORAGE_KEY, JSON.stringify(picks))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // They are found again on the next visit, so nothing is lost.
  }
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

/** The articles to recommend, of those that the user has not typed yet. */
export async function readArticlePicks(isTyped: (id: string) => boolean): Promise<ArticlePick[]> {
  // More than are shown, because some of them may be typed until the next visit.
  const saved = readSavedPicks().filter(({ id }) => !isTyped(id))
  const found = findPicks(isTyped).then(
    (picks) => {
      savePicks(picks)
      return picks
    },
    (error) => {
      console.error('Failed to find articles with practiced words:', error)
      return saved
    },
  )
  const wait = saved.length > 0 ? MAX_WAIT_WITH_SAVED : MAX_WAIT
  const picks = await Promise.race([found, new Promise<ArticlePick[]>((resolve) => setTimeout(() => resolve(saved), wait))])
  return picks.slice(0, MAX_PICKS)
}
