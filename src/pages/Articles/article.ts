import type { CleanLine } from './cleanText'
import { countWords } from './cleanText'
import { findPart, splitParts } from './parts'
import { splitSections } from './study/split'
import { findNextToLearn, getStarts, getUnitAt, goOn, leaveChoice, moveToText, toTextStudy } from './study/study'
import type { LibraryArticle } from '@/resources/articles'
import { libraryArticles } from '@/resources/articles'
import { fetchChapterText, isChapterTextId } from '@/utils/chapterTexts'
import type { ArticleLine, ArticleScore, IArticleProgress, IArticleRecord, IArticleText } from '@/utils/db/articles'
import { createRoundId, readPastedArticle, readProgress, readRound, saveArticleText, savePastedArticle } from '@/utils/db/articles'
import type { SentenceMode } from '@/utils/db/sentences'
import type { IStudy } from '@/utils/db/study'
import { fetchJson } from '@/utils/wordListFetcher'

export type Article = {
  id: string
  /** Missing for an article that the user has pasted. */
  library?: LibraryArticle
  /** Missing for an article of the library. */
  text?: IArticleText
  lines: (ArticleLine & { zh?: string })[]
  /** The first sentence of each part. */
  starts: number[]
}

export const findLibraryArticle = (id: string) => libraryArticles.find((article) => article.id === id)

/** The texts of the library that were downloaded since the page was opened. */
const downloads = new Map<string, Promise<Article | undefined>>()

type Paragraphs = { en: string; zh: string }[][]

function toArticle(library: LibraryArticle, paragraphs: Paragraphs): Article {
  const lines = paragraphs
    .flatMap((rows, paragraph) => rows.map(({ en, zh }) => ({ text: en, zh, paragraph })))
    .map((line, id) => ({ ...line, id }))
  return { id: library.id, library, lines, starts: splitParts(lines) }
}

async function download(id: string): Promise<Article | undefined> {
  const library = findLibraryArticle(id)
  if (library) return toArticle(library, await fetchJson<Paragraphs>(`/article-texts/${id}.json`))
  const text = await fetchChapterText(id)
  return text && toArticle(text.library, text.paragraphs)
}

/** An article with its text, or nothing when it was deleted. Fails without a connection. */
export async function loadArticle(id: string): Promise<Article | undefined> {
  if (!findLibraryArticle(id) && !isChapterTextId(id)) {
    const pasted = await readPastedArticle(id)
    return pasted && { id, ...pasted, starts: splitSections(pasted.lines, []) }
  }
  const saved = downloads.get(id)
  if (saved) return saved
  const article = download(id)
  downloads.set(id, article)
  article.catch(() => downloads.delete(id))
  return article
}

/** Gets the text before the user opens the article. */
export function preloadArticle(id: string) {
  if (findLibraryArticle(id)) loadArticle(id).catch(() => undefined)
}

/** The start of the text, for an article that has no name. */
export function toArticleName(lines: { text: string; code?: string }[]): string {
  const { text } = lines.find(({ code }) => code === undefined) ?? lines[0]
  const words = text.split(' ')
  return words.length <= 8 ? text.replace(/[.,;:]$/, '') : `${words.slice(0, 6).join(' ')}…`
}

/** The name above the text: the one in English, or the one that the user gave. */
export const getHeading = ({ library, text, lines }: Article) =>
  library ? library.title : text && text.name !== toArticleName(lines) && text.name !== lines[0].text ? text.name : undefined

export type LineScoreInMode = Pick<IArticleRecord, 'mode' | 'correctCount' | 'wrongCount' | 'time' | 'mistakes' | 'isPhone'>

/** The typed sentences of a round, by the ids of the sentences. */
export type Results = ReadonlyMap<number, LineScoreInMode>

/** `getTotals` and others take an object. */
export const toRecord = (results: Results): Record<string, LineScoreInMode> =>
  Object.fromEntries(Array.from(results, ([line, result]) => [line, result]))

/** The results of the sentences that the article still has. */
export function toResults({ lines }: Article, records: IArticleRecord[]): Results {
  const ids = new Set(lines.map(({ id }) => id))
  return new Map(records.filter(({ line }) => ids.has(line)).map((record) => [record.line, record]))
}

export const findUntyped = ({ lines }: Article, results: Results) => lines.flatMap(({ id }, index) => (results.has(id) ? [] : index))

/**
 * Where the user goes on after a look at the sentence `index`. One that is typed already leads to the next one that is
 * not, so that nobody types it again by accident.
 */
export function placeAt(article: Article, results: Results, index: number) {
  const { lines, starts } = article
  const untyped = findUntyped(article, results)
  const place = results.has(lines[index].id) && untyped.length > 0 ? (untyped.find((other) => other > index) ?? untyped[0]) : index
  return {
    line: lines[place].id,
    index: place,
    lineCount: lines.length,
    part: findPart(starts, place),
    partCount: starts.length,
    typedCount: lines.length - untyped.length,
  }
}

const NO_RESULTS: Results = new Map()

/** The article with the sections of its study, which are its parts for the typing too. */
export function withSections<T extends Article>(article: T, study: IStudy | undefined): T {
  if (!article.text || !study?.starts.length) return article
  return { ...article, starts: getStarts(study, article.lines) }
}

/** The user is at the sentence `index` now, and in its section. */
export function moveTo(article: Article, progress: IArticleProgress, results: Results, index: number): IArticleProgress {
  const place = placeAt(article, results, index)
  const { study } = progress
  return { ...progress, ...place, ...(study && { study: { ...study, unit: getUnitAt(study, article.lines, place.index) } }) }
}

/**
 * What the user does with an article of their own. One that was typed before it could be read goes on as it was, also after
 * a look at its words.
 */
export function getStudy(article: Article, progress: IArticleProgress): IStudy | undefined {
  if (!article.text) return undefined
  const study = progress.study && leaveChoice(progress.study)
  if (study && study.step !== 'typing' && !(study.step === 'new' && isTypedBefore(progress))) {
    // The section is typed, and the page was closed before the words of the next one.
    const stop = study.step === 'text' ? findNextToLearn(study, article.lines) : undefined
    return stop !== undefined && study.view === 'type' && progress.index >= stop ? goOn(study, article.lines) : study
  }
  return toTextStudy(study, article.lines, article.starts, progress.index)
}

export const createProgress = (article: Article): IArticleProgress => ({
  id: article.id,
  round: createRoundId(),
  ...placeAt(article, NO_RESULTS, 0),
  finishCount: 0,
  scores: {},
  missed: [],
  usedAt: Date.now(),
})

/**
 * Marks the progress as the latest. The time always goes up, also when the clock was put back, or when a backup is from a
 * computer whose clock is ahead. Otherwise it would look older than what is saved.
 */
export const touch = (progress: IArticleProgress): IArticleProgress => ({
  ...progress,
  usedAt: Math.max(Date.now(), progress.usedAt + 1),
})

/** The same article from the start. */
export const startOver = (article: Article, progress: IArticleProgress, mode?: SentenceMode): IArticleProgress =>
  touch({ ...moveTo(article, progress, NO_RESULTS, 0), round: createRoundId(), mode })

/** Whether the user is somewhere in the middle. */
export const isStarted = ({ index, typedCount }: IArticleProgress) => index > 0 || typedCount > 0
/** An article that was only opened has a place too, at its start. */
export const isTypedBefore = (progress: IArticleProgress) => isStarted(progress) || progress.finishCount > 0
/** Whether the last sentence is typed, but the page was closed before the space after it. */
export const isTypedToTheEnd = ({ lineCount, typedCount }: IArticleProgress) => lineCount > 0 && typedCount >= lineCount

/** What the results page shows. It is kept in the history of the browser, so that a refresh shows it again. */
export type Outcome = {
  round: string
  mode: SentenceMode
  /**
   * 'open' when more than half of it was left out, which does not count as finished. 'read' when it was read to its end
   * instead.
   */
  kind: 'finished' | 'open' | 'exercise' | 'read'
  /** The last time in the same way and in the same place, a computer or a phone. */
  before?: ArticleScore
}

/** The words to learn go with the text that has changed. */
export const moveStudy = ({ study }: IArticleProgress, before: Article, after: Article) =>
  study && { study: moveToText(study, before.lines, after.lines) }

/** Another tab can have deleted the article since. Then there is nothing to name. */
export async function renameArticle(id: string, name: string) {
  const pasted = await readPastedArticle(id)
  if (pasted) await saveArticleText({ ...pasted.text, name })
}

const withoutCode = (lines: ArticleLine[]) => {
  const text = lines.filter(({ code }) => code === undefined)
  return text.length > 0 ? text : lines
}

/** Changes the text of an article that the user has pasted. The sentences that stay keep their results. */
export function editArticle(article: Article & { text: IArticleText }, texts: CleanLine[], newName: string) {
  const oldLines = new Map<string, ArticleLine[]>()
  article.lines.forEach((line) => oldLines.set(line.text, [...(oldLines.get(line.text) ?? []), line]))
  // Two computers can change the same article, and must not give their new sentences the same ids.
  const firstNewId = Date.now() * 1000
  const lines = texts.map((line, index) => ({ id: firstNewId + index, ...oldLines.get(line.text)?.shift(), ...line }))
  const { text } = article
  const name = newName || toArticleName(lines)
  return { id: article.id, text: { ...text, name, wordCount: countWords(withoutCode(lines)) }, lines, starts: splitSections(lines, []) }
}

/** Saves another text and name for an article. The user goes on with the same sentence, if it is still there. */
export async function saveEditedArticle(article: Article, name: string, texts: CleanLine[]) {
  if (!article.text) return
  const old = (await readProgress(article.id)) ?? createProgress(article)
  const records = await readRound(article.id, old.round)
  const edited = editArticle({ ...article, text: article.text }, texts, name)
  const results = toResults(edited, records)
  const same = edited.lines.findIndex(({ id }) => id === old.line)
  const moved = { ...old, ...moveStudy(old, article, edited) }
  const place = placeAt(withSections(edited, moved.study), results, same < 0 ? Math.min(old.index, edited.lines.length - 1) : same)
  savePastedArticle(edited.text, edited.lines, touch({ ...moved, ...place }))
}
