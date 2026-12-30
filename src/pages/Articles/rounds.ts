import { getTotals } from '../Sentence/totals'
import type { Article, Outcome, Results } from './article'
import { findUntyped, loadArticle, startOver, toRecord, toResults } from './article'
import type { IArticleProgress } from '@/utils/db/articles'
import { readRound, saveProgress } from '@/utils/db/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import { recordChapterText, recordFinishedText } from '@/utils/mixpanel'

/** Ends a round, and returns its outcome and the progress after it. */
export function finishRound(article: Article, progress: IArticleProgress, results: Results, mode: SentenceMode) {
  const { round } = progress
  const untyped = findUntyped(article, results)
  if (untyped.length > article.lines.length / 2) {
    const next = { ...progress, line: article.lines[untyped[0]].id, index: untyped[0] }
    return { outcome: { round, mode, kind: 'open' } as Outcome, progress: next }
  }
  const { wpm, accuracy } = getTotals({ results: toRecord(results) })
  const missed = Array.from(results.values()).flatMap(({ mistakes }) => mistakes.map(({ word }) => word.toLowerCase()))
  const isPhone = !!results.values().next().value?.isPhone
  // A round in two ways cannot be compared with one in a single way.
  const isOneWay = Array.from(results.values()).every((result) => result.mode === mode && !!result.isPhone === isPhone)
  const scoresName = isPhone ? 'phoneScores' : 'scores'
  const outcome: Outcome = { round, mode, kind: 'finished', before: isOneWay ? progress[scoresName]?.[mode] : undefined }
  const next = {
    ...startOver(article, progress),
    finishCount: progress.finishCount + 1,
    ...(isOneWay && { [scoresName]: { ...progress[scoresName], [mode]: { wpm, accuracy } } }),
    missed: Array.from(new Set(missed)),
    usedAt: progress.usedAt,
  }
  return { outcome, progress: next }
}

/** Counts a round that was typed to its end. The text of a chapter is no article that the user has picked. */
export function recordFinishedArticle({ library }: Article) {
  if (library?.chapterText) recordChapterText('finish')
  else recordFinishedText('article')
}

/** The page was closed after the last sentence, but before the results. */
export async function finishTypedArticle(progress: IArticleProgress) {
  // Without a connection, the next visit does it.
  const article = await loadArticle(progress.id).catch(() => undefined)
  if (!article) return
  const results = toResults(article, await readRound(article.id, progress.round))
  if (findUntyped(article, results).length > 0) return
  const last = Array.from(results.values()).pop()
  if (!last) return
  await saveProgress(finishRound(article, progress, results, last.mode).progress)
  recordFinishedArticle(article)
}
