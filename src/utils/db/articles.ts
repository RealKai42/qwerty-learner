import { getUTCUnixTimestamp } from '..'
import { createId } from './createId'
import type { SentenceMistake, SentenceMode, WordKeys } from './sentences'
import { isMistakeList, isSentenceMode, withValidKeys } from './sentences'
import type { IStudy } from './study'
import { isStudy } from './study'
import { noteRemaining } from '@/utils/backup-folder/removed'
import type { Table } from 'dexie'
import Dexie from 'dexie'

/** A sentence of an article that the user has pasted. */
export type ArticleLine = {
  /**
   * What the records know the sentence by. It is the same after the user has edited the text around it, and in the
   * library it is the number of the sentence.
   */
  id: number
  text: string
  paragraph: number
  /** A row of code as it was, with its spaces, and signs that no keyboard has. The text has what can be typed. */
  code?: string
}

/** An article that the user has pasted, without its text. */
export interface IArticleText {
  id: string
  name: string
  wordCount: number
  // 单位为 ms
  createdAt: number
}

/** The text is apart, so that the list does not have to read whole books. */
export interface IArticleBody {
  id: string
  lines: ArticleLine[]
}

export type ArticleScore = { wpm: number; accuracy: number }

/** Where the user is in an article, of the library or pasted. It says nothing about the text of the library. */
export interface IArticleProgress {
  /** The id of the article. */
  id: string
  /** The records of the current round have the same. */
  round: string
  /** The sentence to go on with. */
  line: number
  /** The place of that sentence, for the list, which does not know the texts. */
  index: number
  lineCount: number
  part: number
  partCount: number
  /** How many sentences of this round are typed. */
  typedCount: number
  /** How this round is typed, when that is not what the user has chosen for all articles. */
  mode?: SentenceMode
  /** How often the whole article was typed. */
  finishCount: number
  /** The last result for each way to type. */
  scores: Partial<Record<SentenceMode, ArticleScore>>
  /** The same for what was typed on the screen of a phone, which is not as fast. */
  phoneScores?: Partial<Record<SentenceMode, ArticleScore>>
  /** The words with a mistake in the last round, in lower case. */
  missed: string[]
  /** For someone who learns the words of the article before reading it. */
  study?: IStudy
  // 单位为 ms
  usedAt: number
}

/** One typed sentence. Records are only added, never changed, as for the example sentences. */
export interface IArticleRecord {
  id: string
  article: string
  round: string
  line: number
  mode: SentenceMode
  // 单位为 s
  timeStamp: number
  // 单位为 ms，不包括停下来的时间
  time: number
  correctCount: number
  wrongCount: number
  mistakes: SentenceMistake[]
  /** One for each word that was typed. */
  keys?: WordKeys[]
  /** Typed on the screen of a phone. */
  isPhone?: boolean
}

/** A database of its own, for the same reason as the word book: older versions could not open a newer RecordDB. */
class ArticleDB extends Dexie {
  texts!: Table<IArticleText, string>
  bodies!: Table<IArticleBody, string>
  progress!: Table<IArticleProgress, string>
  records!: Table<IArticleRecord, string>

  constructor() {
    super('ArticleDB')
    this.version(1).stores({
      texts: 'id',
      bodies: 'id',
      progress: 'id',
      records: 'id,timeStamp,[article+round]',
    })
  }
}

export const articleDB = new ArticleDB()

type Rows = { texts: IArticleText; bodies: IArticleBody; progress: IArticleProgress; records: IArticleRecord }
type TableName = keyof Rows

/** A row to save, or to delete when there is none. */
type Change = { [Name in TableName]: { table: Name; id: string; row?: Rows[Name] } }[TableName]

const toChange = <Name extends TableName>(table: Name, row: Rows[Name]) => ({ table, id: row.id, row }) as Change

const isText = (value: unknown): value is string => typeof value === 'string' && value !== ''
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isTextRow = (value: unknown) =>
  isObject(value) && isText(value.id) && isText(value.name) && isCount(value.wordCount) && isCount(value.createdAt)
const isLine = (value: unknown) =>
  isObject(value) &&
  isCount(value.id) &&
  isText(value.text) &&
  isCount(value.paragraph) &&
  (value.code === undefined || typeof value.code === 'string')
const isLineList = (value: unknown) =>
  Array.isArray(value) && value.length > 0 && value.every(isLine) && new Set(value.map(({ id }) => id)).size === value.length
const isScore = (value: unknown) => isObject(value) && isCount(value.wpm) && isCount(value.accuracy)
const isScores = (value: unknown) =>
  isObject(value) && Object.entries(value).every(([mode, score]) => isSentenceMode(mode) && isScore(score))
export const isProgressRow = (value: unknown): value is IArticleProgress =>
  isObject(value) &&
  isText(value.id) &&
  isText(value.round) &&
  ['line', 'index', 'lineCount', 'part', 'partCount', 'typedCount', 'finishCount', 'usedAt'].every((name) => isCount(value[name])) &&
  (value.mode === undefined || isSentenceMode(value.mode)) &&
  isScores(value.scores) &&
  (value.phoneScores === undefined || isScores(value.phoneScores)) &&
  Array.isArray(value.missed) &&
  value.missed.every((word) => typeof word === 'string') &&
  (value.study === undefined || isStudy(value.study))
export const isRecordRow = (value: unknown): value is IArticleRecord =>
  isObject(value) &&
  [value.id, value.article, value.round].every(isText) &&
  [value.line, value.timeStamp, value.time, value.correctCount, value.wrongCount].every(isCount) &&
  isSentenceMode(value.mode) &&
  isMistakeList(value.mistakes)

const UNSAVED_KEY = 'unsavedArticles'

const isSameRow = (a: Change, b: Change) => a.table === b.table && a.id === b.id

/** Only what is small, and hard to do again. A book would fill the storage. */
const readUnsavedCopy = (): Change[] => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(UNSAVED_KEY) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.flatMap((row: unknown): Change[] =>
      isRecordRow(row) ? [toChange('records', withValidKeys(row))] : isProgressRow(row) ? [toChange('progress', row)] : [],
    )
  } catch {
    return []
  }
}

/** Changes only the given rows, because another tab may have some of its own here. */
function updateUnsavedCopy({ added = [], removed = [] }: { added?: Change[]; removed?: Change[] }) {
  try {
    const others = readUnsavedCopy().filter((change) => ![...added, ...removed].some((other) => isSameRow(change, other)))
    const rows = [...others, ...added].flatMap(({ table, row }) => (row && (table === 'records' || table === 'progress') ? row : []))
    if (rows.length > 0) localStorage.setItem(UNSAVED_KEY, JSON.stringify(rows))
    else localStorage.removeItem(UNSAVED_KEY)
  } catch {
    // The storage is blocked or full. The rows stay in memory until the page is closed.
  }
}

/**
 * Changes on their way to the database. A write can fail, because the browser is out of space or does not save at all.
 * Until it works, everything reads the changes from here, so that the user can go on.
 */
let unsaved: Change[] = readUnsavedCopy()
let version = 0
let hasFailed = false
const listeners = new Set<() => void>()

const notify = () => {
  version++
  listeners.forEach((listener) => listener())
}

/** For `useSyncExternalStore`: every change here, also one that the database does not have yet. */
export const subscribeToArticles = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const getArticlesVersion = () => version
/** Whether something is only in memory, because the last try to save it has failed. */
export const hasArticleSaveFailed = () => hasFailed

/** Tries to save what is not in the database yet. */
export async function saveUnsavedArticles() {
  const changes = unsaved
  if (changes.length === 0) return
  try {
    await articleDB.transaction('rw', articleDB.tables, async () => {
      for (const { table, id, row } of changes) {
        if (!row) await articleDB[table].delete(id)
        else if (table === 'progress') {
          // A copy from an earlier visit can be older than what another tab has saved since.
          const saved = await articleDB.progress.get(id)
          // And another tab can have finished the article, while this one is still in the round before.
          const isOld = saved && (saved.usedAt > row.usedAt || saved.finishCount > row.finishCount)
          if (!isOld) await articleDB.progress.put(row)
        } else await (articleDB[table] as Table<Rows[TableName], string>).put(row)
      }
    })
    unsaved = unsaved.filter((change) => !changes.includes(change))
    updateUnsavedCopy({ removed: changes.filter((change) => !unsaved.some((other) => isSameRow(change, other))) })
    hasFailed = unsaved.length > 0 && hasFailed
  } catch (error) {
    console.error('保存文章时出错：', error)
    hasFailed = true
  }
  notify()
}

function change(changes: Change[]) {
  unsaved = [...unsaved.filter((old) => !changes.some((change) => isSameRow(old, change))), ...changes]
  updateUnsavedCopy({ added: changes })
  notify()
  return saveUnsavedArticles()
}

/** A database that never answers must not keep the articles away. In milliseconds. */
const MAX_WAIT = 3000

/** The rows of the database together with the changes that it does not have yet. Goes on without a database. */
async function read<Name extends TableName>(
  table: Name,
  query: () => Promise<(Rows[Name] | undefined)[]>,
  isWanted: (row: Rows[Name]) => boolean = () => true,
): Promise<Rows[Name][]> {
  const saved = await Promise.race([
    query().catch((error) => {
      console.error('读取文章时出错：', error)
      return []
    }),
    new Promise<never[]>((resolve) => {
      window.setTimeout(() => resolve([]), MAX_WAIT)
    }),
  ])
  const changes = unsaved.filter((change) => change.table === table)
  const changedIds = new Set(changes.map(({ id }) => id))
  const rows = saved.flatMap((row) => (row && !changedIds.has(row.id) ? (row as Rows[Name]) : []))
  return [...rows, ...changes.flatMap(({ row }) => (row ? (row as Rows[Name]) : [])).filter(isWanted)]
}

export const readArticleTexts = () => read('texts', () => articleDB.texts.toArray())
export const readAllProgress = () => read('progress', () => articleDB.progress.toArray())

export async function readProgress(id: string): Promise<IArticleProgress | undefined> {
  const [progress] = await read(
    'progress',
    async () => [await articleDB.progress.get(id)],
    (row) => row.id === id,
  )
  return progress
}

/** The dictionaries with the words of the articles that the user reads. */
export const readStudyDicts = async (): Promise<Set<string>> =>
  new Set((await articleDB.progress.toArray()).flatMap(({ study }) => study?.dict ?? []))

/** What the database has, also when this tab has a change that is not saved yet. */
export const readSavedProgress = (id: string) => articleDB.progress.get(id).catch(() => undefined)

/** An article that the user has pasted, or nothing when it was deleted. */
export async function readPastedArticle(id: string): Promise<{ text: IArticleText; lines: ArticleLine[] } | undefined> {
  const [[text], [body]] = await Promise.all([
    read(
      'texts',
      async () => [await articleDB.texts.get(id)],
      (row) => row.id === id,
    ),
    read(
      'bodies',
      async () => [await articleDB.bodies.get(id)],
      (row) => row.id === id,
    ),
  ])
  return text && body && { text, lines: body.lines }
}

/** The records of one round. A sentence that was typed twice has two, and the last one counts. */
export const readRound = (article: string, round: string) =>
  read(
    'records',
    () => articleDB.records.where({ article, round }).sortBy('id'),
    (row) => row.article === article && row.round === round,
  )

export { createId as createRoundId }

export const savePastedArticle = (text: IArticleText, lines: ArticleLine[], progress: IArticleProgress) =>
  change([toChange('texts', text), toChange('bodies', { id: text.id, lines }), toChange('progress', progress)])

export const saveArticleText = (text: IArticleText) => change([toChange('texts', text)])

export const saveProgress = (progress: IArticleProgress) => change([toChange('progress', progress)])

/** The sentence and the place after it are saved together. Without `progress`, it is only an exercise. */
export function saveArticleRecord(record: Omit<IArticleRecord, 'id' | 'timeStamp'>, progress?: IArticleProgress) {
  const saved = { ...record, id: createId(), timeStamp: getUTCUnixTimestamp() }
  change([toChange('records', saved), ...(progress ? [toChange('progress', progress)] : [])])
  return saved
}

/** Deletes an article of the user, and returns a function that brings it back. The typed sentences still count as practice. */
export async function deletePastedArticle(id: string): Promise<() => Promise<void>> {
  const [article, progress] = await Promise.all([readPastedArticle(id), readProgress(id)])
  await change([
    { table: 'texts', id },
    { table: 'bodies', id },
    { table: 'progress', id },
  ])
  return async () => {
    if (!article) return
    const { text, lines } = article
    await change([toChange('texts', text), toChange('bodies', { id, lines }), ...(progress ? [toChange('progress', progress)] : [])])
  }
}

/* The backup */

export type ArticleBackup = {
  texts: (IArticleText & { lines: ArticleLine[] })[]
  progress: IArticleProgress[]
  records: IArticleRecord[]
}

/** How many records are read at once, so that the page does not stop for long-time users. */
const CHUNK_LENGTH = 2000

async function readAllRecords(): Promise<IArticleRecord[]> {
  const records: IArticleRecord[] = []
  for (let lastId = ''; ;) {
    const chunk = await articleDB.records.where(':id').above(lastId).limit(CHUNK_LENGTH).toArray()
    records.push(...chunk)
    if (chunk.length < CHUNK_LENGTH) return records
    lastId = chunk[chunk.length - 1].id
  }
}

/** Every typed sentence, also what the database does not have yet. */
export const readArticleRecords = () => read('records', readAllRecords)

/** Everything about the articles, for a backup. Throws when the database can't be read: such a backup would not be complete. */
export async function readArticleBackup(): Promise<ArticleBackup> {
  await articleDB.open()
  const saved = await articleDB.transaction('r', articleDB.tables, async () => ({
    texts: await articleDB.texts.toArray(),
    bodies: await articleDB.bodies.toArray(),
    progress: await articleDB.progress.toArray(),
    records: await readAllRecords(),
  }))
  const withUnsaved = <Name extends TableName>(table: Name, rows: Rows[Name][]) => read(table, async () => rows) as Promise<Rows[Name][]>
  const [texts, bodies, progress, records] = await Promise.all([
    withUnsaved('texts', saved.texts),
    withUnsaved('bodies', saved.bodies),
    withUnsaved('progress', saved.progress),
    withUnsaved('records', saved.records),
  ])
  const linesById = new Map(bodies.map(({ id, lines }) => [id, lines]))
  return {
    texts: texts.flatMap((text) => {
      const lines = linesById.get(text.id)
      return lines ? { ...text, lines } : []
    }),
    progress,
    records,
  }
}

/** The articles in a backup. An older backup has none. Throws when one of them is broken. */
export function parseArticles(value: unknown): ArticleBackup {
  if (value === undefined) return { texts: [], progress: [], records: [] }
  const isListOf = (list: unknown, isRow: (row: unknown) => boolean) => Array.isArray(list) && list.every(isRow)
  if (
    !isObject(value) ||
    !isListOf(value.texts, (row) => isTextRow(row) && isLineList((row as { lines?: unknown }).lines)) ||
    !isListOf(value.progress, isProgressRow) ||
    !isListOf(value.records, isRecordRow)
  ) {
    throw new Error('The backup has a broken article')
  }
  const backup = value as ArticleBackup
  return { ...backup, records: backup.records.map(withValidKeys) }
}

async function findMissing<T extends { id: string }>(table: Table<unknown, string>, rows: T[]): Promise<T[]> {
  const ids = new Set(await table.toCollection().primaryKeys())
  return Array.from(new Map(rows.map((row) => [row.id, row])).values()).filter(({ id }) => !ids.has(id))
}

/** How many articles and sentences are only in the backup. */
export async function countMissingArticles({ texts, records }: ArticleBackup) {
  await saveUnsavedArticles()
  const [newTexts, newRecords] = await Promise.all([findMissing(articleDB.texts, texts), findMissing(articleDB.records, records)])
  return { articleCount: newTexts.length, sentenceCount: newRecords.length }
}

const isSameProgress = (a: IArticleProgress | undefined, b: IArticleProgress) =>
  a !== undefined && a.round === b.round && a.usedAt === b.usedAt && a.finishCount === b.finishCount

/** Whether the merged scores have nothing that was not there before. */
const hasSameScores = (old: IArticleProgress, merged: IArticleProgress) =>
  (['scores', 'phoneScores'] as const).every((name) =>
    Object.entries(merged[name] ?? {}).every(([mode, { wpm, accuracy }]) => {
      const score = old[name]?.[mode as SentenceMode]
      return score?.wpm === wpm && score.accuracy === accuracy
    }),
  )

/**
 * Adds what is only in the backup, all or nothing. The articles and records here are never changed. The place in an
 * article is the one of the last practice.
 */
export async function addMissingArticles(backup: ArticleBackup) {
  // What only waits for the database must not look as if it were missing.
  await saveUnsavedArticles()
  const added = await articleDB.transaction('rw', articleDB.tables, async () => {
    const texts = await findMissing(articleDB.texts, backup.texts)
    const records = await findMissing(articleDB.records, backup.records)
    await articleDB.texts.bulkAdd(texts.map(({ id, name, wordCount, createdAt }) => ({ id, name, wordCount, createdAt })))
    await articleDB.bodies.bulkPut(texts.map(({ id, lines }) => ({ id, lines })))
    await articleDB.records.bulkAdd(records)

    const places: { old?: IArticleProgress; merged: IArticleProgress }[] = []
    for (const place of backup.progress) {
      const old = await articleDB.progress.get(place.id)
      const isOldNewer = !!old && old.usedAt >= place.usedAt
      const [older, newer] = isOldNewer ? [place, old] : [old, place]
      const phoneScores = { ...older?.phoneScores, ...newer.phoneScores }
      const merged: IArticleProgress = {
        ...newer,
        finishCount: Math.max(old?.finishCount ?? 0, place.finishCount),
        // One device does not know the scores of the other.
        scores: { ...older?.scores, ...newer.scores },
        ...(Object.keys(phoneScores).length > 0 && { phoneScores }),
      }
      if (old && isSameProgress(old, merged) && hasSameScores(old, merged)) continue
      await articleDB.progress.put(merged)
      places.push({ old, merged })
    }
    if (records.length > 0) noteRemaining({ articles: await articleDB.records.count() })
    const textPlaces = await articleDB.progress.bulkGet(texts.map(({ id }) => id))
    return { texts, records, places, textPlaces }
  })
  notify()

  const isEmpty = added.texts.length + added.records.length + added.places.length === 0
  /** Takes it away again. An article that the user has typed since stays. A second time changes nothing. */
  const undo = async () => {
    await saveUnsavedArticles()
    const left = await articleDB.transaction('rw', articleDB.tables, async () => {
      const usedIds = new Set<string>()
      // The place of an article can come from another backup than its text.
      for (const [index, { id }] of Array.from(added.texts.entries())) {
        const place = await articleDB.progress.get(id)
        if (place && !isSameProgress(added.textPlaces[index], place)) usedIds.add(id)
      }
      for (const { old, merged } of added.places) {
        if (!isSameProgress(await articleDB.progress.get(merged.id), merged)) {
          usedIds.add(merged.id)
          continue
        }
        if (old) await articleDB.progress.put(old)
        else await articleDB.progress.delete(merged.id)
      }
      const textIds = added.texts.map(({ id }) => id).filter((id) => !usedIds.has(id))
      await articleDB.texts.bulkDelete(textIds)
      await articleDB.bodies.bulkDelete(textIds)
      await articleDB.records.bulkDelete(added.records.map(({ id }) => id))
      return articleDB.records.count()
    })
    noteRemaining({ articles: left })
    notify()
  }
  return { articleCount: added.texts.length, sentenceCount: added.records.length, undo: isEmpty ? undefined : undo }
}
