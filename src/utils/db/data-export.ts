import { db } from '.'
import { getCurrentDate, recordDataAction } from '..'
import type { ArticleBackup } from './articles'
import { addMissingArticles, articleDB, countMissingArticles, parseArticles, readArticleBackup } from './articles'
import { readRows } from './backup-rows'
import type { ICardRecord } from './cards'
import { addMissingCards, findMissingCards, parseCards, readAllCards, removeCards } from './cards'
import { countRecords } from './count'
import type { CustomDictBackup, CustomDictPreview } from './custom-dict-db'
import { parseCustomDicts, previewCustomDicts, readCustomDictBackup, uniteCustomDicts } from './custom-dict-db'
import { mergeCustomDictBackup } from './custom-dicts'
import { knownWordsDB } from './known-words'
import type { BackupRecords, RecordCounts } from './merge-records'
import { countNewRecords, mergeRecords, removeRecords, toNewIds, uniteWordRecords } from './merge-records'
import type { IWordBookEntry } from './record'
import type { ISentenceRecord } from './sentences'
import { addMissingSentences, findMissingSentences, parseSentences, readAllSentences, removeSentences } from './sentences'
import { addMissingWords, entryKey, removeAddedWords, wordBookDB } from './word-book'
import { countOpenDrafts } from './wordDraft'
import i18n from '@/i18n'
import { getRecordedPlace } from '@/pages/Gallery-N/hooks/useDictPlace'
import { backupInfoAtom } from '@/store/backupInfoAtom'
import type { BackupState } from '@/store/backupStateAtom'
import {
  applyPlaceAtom,
  applySettingsAtom,
  detachReviewAtom,
  getBackupPlacesAtom,
  mergePlacesAtom,
  parseBackupState,
  readSettings,
} from '@/store/backupStateAtom'
import { rememberChapterPlaces } from '@/store/chapterPlaces'
import { countGuesses, mergeClueRoundsAtom, readRounds } from '@/store/clueGuessAtom'
import { showNotice } from '@/store/noticeAtom'
import type { Rounds } from '@/utils/clueGuess/rounds'
import { findNewRounds, parseRounds } from '@/utils/clueGuess/rounds'
import { resetSchedule } from '@/utils/review'
import { getDefaultStore } from 'jotai'

/** The library expects a global `regeneratorRuntime`, which no browser has. */
async function loadExportImport() {
  await import('regenerator-runtime/runtime')
  await import('dexie-export-import')
}

export type ExportProgress = {
  totalRows?: number
  completedRows: number
  done: boolean
}

/** Where the user is in each dictionary, for a backup. */
export async function readPlaces() {
  const { current, places } = getDefaultStore().get(getBackupPlacesAtom)
  if (!current) return { places }
  // The time of the last practice, not of the backup. Otherwise the backup of a computer that was not used for months
  // would count as newer than the practice on another one.
  const leftAt = (await getRecordedPlace(current.dictId))?.time ?? 0
  return {
    currentDict: current.dictId,
    places: { ...places, [current.dictId]: { chapter: current.chapter, progress: current.progress, leftAt } },
  }
}

/**
 * Everything that is not in the database of the records. It travels as extra fields of the backup, which older
 * versions ignore.
 */
export const readBackupExtras = () => readExtras(readCustomDictBackup)

async function readExtras<T>(readDicts: () => Promise<T>) {
  const [wordBook, knownWords, sentences, articles, customDicts, cards, places] = await Promise.all([
    wordBookDB.words.toArray(),
    knownWordsDB.words.toArray(),
    readAllSentences(),
    readArticleBackup(),
    readDicts(),
    readAllCards(),
    readPlaces(),
  ])
  return {
    wordBook,
    knownWords,
    sentences,
    articles,
    customDicts,
    cards,
    clueGuess: readRounds(),
    ...places,
    settings: readSettings(),
    exportedAt: Date.now(),
  }
}

export async function exportDatabase(callback: (exportProgress: ExportProgress) => boolean) {
  const [pako, { saveAs }] = await Promise.all([import('pako'), import('file-saver'), loadExportImport()])

  const blob = await db.export({
    progressCallback: ({ totalRows, completedRows, done }) => {
      return callback({ totalRows, completedRows, done })
    },
  })
  const [backupCount, wordCount, chapterCount] = await Promise.all([countRecords(), db.wordRecords.count(), db.chapterRecords.count()])

  // Dictionaries that can't be read must not keep the records from being saved, but the user has to know.
  let areDictsMissing = false
  const extras = await readExtras(() =>
    readCustomDictBackup().catch((error) => {
      console.error('The dictionaries could not be read:', error)
      areDictsMissing = true
      return undefined
    }),
  )
  const json = JSON.stringify({ ...JSON.parse(await blob.text()), ...extras })
  const compressed = pako.gzip(json)
  const compressedBlob = new Blob([compressed])
  const currentDate = getCurrentDate()
  saveAs(compressedBlob, `Qwerty-Learner-User-Data-${currentDate}${areDictsMissing ? '-without-dictionaries' : ''}.gz`)
  if (areDictsMissing) showNotice(i18n.t('settings.data.withoutDicts'))
  const info = { backupAt: extras.exportedAt, backupCount, guessCount: Object.values(extras.clueGuess).flat().length }
  getDefaultStore().set(backupInfoAtom, info)
  recordDataAction({ type: 'export', size: compressedBlob.size, wordCount, chapterCount })
  return info
}

export type Backup = {
  fileName: string
  size: number
  records: BackupRecords
  wordBook: IWordBookEntry[]
  knownWords: IWordBookEntry[]
  sentences: ISentenceRecord[]
  articles: ArticleBackup
  customDicts: CustomDictBackup
  /** The answers on the cards. Empty in an older backup. */
  cards: ICardRecord[]
  /** The guessed words. Empty in an older backup. */
  clueGuess: Rounds
  /** Missing in a backup from before the places and settings were part of it. */
  state?: BackupState
  /** In milliseconds. Missing in an older backup. */
  exportedAt?: number
}

/** Let the user choose a file. Nothing happens when they close the picker. */
export function pickBackupFile(onPick: (file: File) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'application/gzip'
  input.addEventListener('change', () => {
    const file = input.files?.[0]
    if (file) onPick(file)
  })
  input.click()
}

/** The words of a list in the backup. An older backup does not have every list. */
function readWords(words: unknown): IWordBookEntry[] {
  if (!Array.isArray(words)) return []
  // A word without its key can't be saved, and one without its meanings can't be shown.
  const isWord = (word: Partial<IWordBookEntry> | null) =>
    [word?.language, word?.name, word?.notation].every((part) => typeof part === 'string') && Array.isArray(word?.trans)
  if (!words.every(isWord)) throw new Error('The backup has a broken word')
  return words
}

/** Read and check a backup without changing any data. Throws when the file is not a complete backup. */
export async function readBackup(file: File): Promise<Backup> {
  const pako = await import('pako')
  const json = pako.ungzip(await file.arrayBuffer(), { to: 'string' })
  const content = JSON.parse(json)
  if (content?.formatName !== 'dexie' || content.data?.databaseName !== db.name || !Array.isArray(content.data.data)) {
    throw new Error('The file is not a backup of this site')
  }
  const tables = readRows(content.data.data)
  const rowsOf = (name: keyof BackupRecords) => tables.find(({ tableName }) => tableName === name)?.rows ?? []

  const customDicts = parseCustomDicts(content.customDicts)

  return {
    fileName: file.name,
    size: file.size,
    records: { wordRecords: rowsOf('wordRecords'), chapterRecords: rowsOf('chapterRecords'), reviewRecords: rowsOf('reviewRecords') },
    wordBook: readWords(content.wordBook),
    knownWords: readWords(content.knownWords),
    sentences: parseSentences(content.sentences),
    articles: parseArticles(content.articles),
    customDicts,
    cards: parseCards(content.cards),
    clueGuess: parseRounds(content.clueGuess),
    state: parseBackupState(content, new Set(customDicts.dicts.map((dict) => dict.id))),
    exportedAt: typeof content.exportedAt === 'number' ? content.exportedAt : undefined,
  }
}

export type MergePreview = RecordCounts & {
  /** Whether this browser has nothing that was practiced. */
  isEmpty: boolean
  newSavedWords: number
  newKnownWords: number
  /** Of the examples and of the articles. */
  newSentences: number
  /** The ones that the user has pasted. */
  newArticles: number
  customDicts: CustomDictPreview
  /** The rounds of guessed words. */
  newClueRounds: number
  newCards: number
}

/** What the backup would bring, without changing anything. */
export async function previewMerge({
  records,
  wordBook,
  knownWords,
  sentences,
  articles,
  customDicts,
  cards,
  clueGuess,
}: Backup): Promise<MergePreview> {
  const countMissing = async (table: typeof wordBookDB.words, entries: IWordBookEntry[]) => {
    const keys = new Set((await table.toCollection().primaryKeys()).map((key) => JSON.stringify(key)))
    return new Set(entries.map((entry) => JSON.stringify(entryKey(entry.language, entry))).filter((key) => !keys.has(key))).size
  }
  const [counts, total, newSavedWords, newKnownWords, missingSentences, missingArticles, missingCards, pastedCount] = await Promise.all([
    countNewRecords(records),
    countRecords(),
    countMissing(wordBookDB.words, wordBook),
    countMissing(knownWordsDB.words, knownWords),
    findMissingSentences(sentences),
    countMissingArticles(articles),
    findMissingCards(cards),
    articleDB.texts.count(),
  ])
  return {
    ...counts,
    isEmpty: total === countOpenDrafts() && pastedCount === 0,
    newSavedWords,
    newKnownWords,
    newSentences: missingSentences.length + missingArticles.sentenceCount,
    newArticles: missingArticles.articleCount,
    customDicts: await previewCustomDicts(customDicts),
    newClueRounds: Object.keys(findNewRounds(readRounds(), clueGuess)).length,
    newCards: missingCards.length,
  }
}

type MergeOptions = {
  /** Goes on in the dictionary of the newest backup, where the user left it. */
  isTakingPlace: boolean
  /** Uses the settings of the newest backup. */
  isTakingSettings: boolean
  onProgress: (progress: number) => void
}

export type MergeResult = {
  addedCount: number
  addedSentenceCount: number
  addedArticleCount: number
  /** Missing when the backup has nothing new. */
  undo?: () => Promise<void>
}

/** The state with the ids that the finished words of a chapter in progress have in this browser. */
function withNewIds(state: BackupState, wordIds: Map<unknown, number>): BackupState {
  const places = Object.entries(state.places).map(([dictId, place]) => {
    const stats = place.progress?.stats
    if (!place.progress || !stats) return [dictId, place]
    const wordRecordIds = toNewIds(stats.wordRecordIds, wordIds)
    return [dictId, { ...place, progress: { ...place.progress, stats: { ...stats, wordRecordIds } } }]
  })
  return { ...state, places: Object.fromEntries(places) }
}

/**
 * Adds what is only in the backup. The current records and words are never changed or removed, so whatever stops this
 * halfway, nothing is lost, and the same backup can be merged again.
 */
export async function mergeBackup(backup: Backup, { isTakingPlace, isTakingSettings, onProgress }: MergeOptions): Promise<MergeResult> {
  const store = getDefaultStore()
  const wasEmpty = (await countRecords()) + countGuesses() === 0
  const undos: (() => unknown)[] = []
  // The last change first. Each step can run twice, so a failed undo can be tried again.
  const undo = async () => {
    for (const step of [...undos].reverse()) await step()
  }

  try {
    const { addedIds, wordIds } = await mergeRecords(backup.records, onProgress)
    if (Object.values(addedIds).some((ids) => ids.length > 0)) {
      undos.push(async () => {
        await removeRecords(addedIds)
        resetSchedule()
      })
    }
    resetSchedule()
    store.set(detachReviewAtom, addedIds.reviewRecords)

    for (const [table, entries] of [
      [wordBookDB.words, backup.wordBook],
      [knownWordsDB.words, backup.knownWords],
    ] as const) {
      const added = await addMissingWords(table, entries)
      if (added.length > 0) undos.push(() => removeAddedWords(table, added))
    }

    const addedSentences = await addMissingSentences(backup.sentences)
    if (addedSentences.length > 0) undos.push(() => removeSentences(addedSentences))

    const addedCards = await addMissingCards(backup.cards)
    if (addedCards.length > 0) undos.push(() => removeCards(addedCards))

    const addedArticles = await addMissingArticles(backup.articles)
    if (addedArticles.undo) undos.push(addedArticles.undo)

    // Before the places: a place in a dictionary that is not here yet would be dropped.
    const mergedDicts = await mergeCustomDictBackup(backup.customDicts)
    if (mergedDicts.undo) undos.push(mergedDicts.undo)

    const undoClueRounds = store.set(mergeClueRoundsAtom, backup.clueGuess)
    if (undoClueRounds) undos.push(undoClueRounds)

    if (backup.state) {
      const state = withNewIds(backup.state, wordIds)
      const restoreChapterPlaces = rememberChapterPlaces()
      const undoPlaces = store.set(mergePlacesAtom, state)
      if (undoPlaces) undos.push(undoPlaces, restoreChapterPlaces)
      if (isTakingPlace) {
        const undoPlace = store.set(applyPlaceAtom, state)
        if (undoPlace) undos.push(undoPlace, restoreChapterPlaces)
      }
      if (isTakingSettings) undos.push(store.set(applySettingsAtom, state))
    }

    const [total, wordCount, chapterCount] = await Promise.all([countRecords(), db.wordRecords.count(), db.chapterRecords.count()])
    // The file is then a backup of everything that is here.
    const guessCount = countGuesses()
    if (wasEmpty && total + guessCount > 0 && backup.exportedAt) {
      const { backupAt, backupCount, guessCount: oldGuessCount } = store.get(backupInfoAtom)
      store.set(backupInfoAtom, { backupAt: backup.exportedAt, backupCount: total, guessCount })
      undos.push(() => store.set(backupInfoAtom, { backupAt, backupCount, guessCount: oldGuessCount }))
    }
    recordDataAction({ type: 'import', size: backup.size, wordCount, chapterCount })
    return {
      addedCount: addedIds.wordRecords.length,
      addedSentenceCount: addedSentences.length + addedArticles.sentenceCount,
      addedArticleCount: addedArticles.articleCount,
      undo: undos.length > 0 ? undo : undefined,
    }
  } catch (error) {
    await undo()
    throw error
  }
}

/** The oldest first, so that the places and settings of the newest one win. */
const byAge = (backups: Backup[]) => [...backups].sort((a, b) => (a.exportedAt ?? 0) - (b.exportedAt ?? 0))

/**
 * The first backup with an article brings its text, and the later ones do not change it. So an article that the user has
 * edited comes only from the newest backup that has it.
 */
function withoutOlderTexts(backups: Backup[]): Backup[] {
  const newest = new Map(backups.flatMap(({ articles }, index) => articles.texts.map(({ id }) => [id, index] as const)))
  return backups.map((backup, index) => {
    const texts = backup.articles.texts.filter(({ id }) => newest.get(id) === index)
    return { ...backup, articles: { ...backup.articles, texts } }
  })
}

const uniqueById = <T extends { id: unknown }>(rows: T[]): T[] => Array.from(new Map(rows.map((row) => [row.id, row])).values())

/** What several backups would bring together. */
export async function previewBackups(backups: Backup[]): Promise<MergePreview> {
  if (backups.length === 1) return previewMerge(backups[0])
  const wordRecords = uniteWordRecords(backups.map(({ records }) => records.wordRecords))
  return previewMerge({
    ...backups[0],
    records: { wordRecords, chapterRecords: [], reviewRecords: [] },
    wordBook: backups.flatMap(({ wordBook }) => wordBook),
    knownWords: backups.flatMap(({ knownWords }) => knownWords),
    sentences: Array.from(new Map(backups.flatMap(({ sentences }) => sentences).map((sentence) => [sentence.id, sentence])).values()),
    articles: {
      texts: uniqueById(backups.flatMap(({ articles }) => articles.texts)),
      progress: [],
      records: uniqueById(backups.flatMap(({ articles }) => articles.records)),
    },
    cards: uniqueById(backups.flatMap(({ cards }) => cards)),
    customDicts: uniteCustomDicts(backups.map(({ customDicts }) => customDicts)),
    clueGuess: backups.reduce<Rounds>((all, { clueGuess }) => ({ ...all, ...findNewRounds(all, clueGuess) }), {}),
  })
}

/** Merges one backup after the other. When one of them fails, all of them are taken back. */
export async function mergeBackups(backups: Backup[], { isTakingPlace, isTakingSettings, onProgress }: MergeOptions): Promise<MergeResult> {
  const sorted = withoutOlderTexts(byAge(backups))
  const results: MergeResult[] = []
  const undo = async () => {
    for (const result of [...results].reverse()) await result.undo?.()
  }
  try {
    for (const [index, backup] of Array.from(sorted.entries())) {
      results.push(
        await mergeBackup(backup, {
          isTakingPlace: isTakingPlace && index === sorted.length - 1,
          isTakingSettings: isTakingSettings && index === sorted.length - 1,
          onProgress: (progress) => onProgress((index + progress) / sorted.length),
        }),
      )
    }
  } catch (error) {
    await undo()
    throw error
  }
  return {
    addedCount: results.reduce((sum, { addedCount }) => sum + addedCount, 0),
    addedSentenceCount: results.reduce((sum, { addedSentenceCount }) => sum + addedSentenceCount, 0),
    addedArticleCount: results.reduce((sum, { addedArticleCount }) => sum + addedArticleCount, 0),
    undo: results.some((result) => result.undo) ? undo : undefined,
  }
}
