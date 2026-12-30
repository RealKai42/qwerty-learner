import { forgetInterruptedWord, saveInterruptedWords, watchInterruptedWords } from './interruptedWords'
import type { IChapterRecord, IReviewRecord, IRevisionDictRecord, IWordRecord, LetterMistakes } from './record'
import { ChapterRecord, MISSED_PRACTICE_CHAPTER, ReviewRecord, WordRecord, getWordContent } from './record'
import { countFailedWord } from './saveFailure'
import type { WordDraft } from './wordDraft'
import i18n from '@/i18n'
import { TypingDispatchContext, TypingStateActionType } from '@/pages/Typing/store'
import type { TypingState } from '@/pages/Typing/store/type'
import { chapterReviewAtom, currentChapterAtom, currentDictIdAtom, isReviewModeAtom, missedPracticeAtom } from '@/store'
import { showNotice } from '@/store/noticeAtom'
import { isPracticeListId, wordBookPracticeAtom } from '@/store/wordBookAtom'
import type { WordDictationType } from '@/typings'
import { countUpTo, noteRemaining, readSavedEnds } from '@/utils/backup-folder/removed'
import { getAllNames, getCurrentName } from '@/utils/renamedWords'
import type { Table } from 'dexie'
import Dexie from 'dexie'
import { useAtomValue } from 'jotai'
import { useCallback, useContext } from 'react'

class RecordDB extends Dexie {
  wordRecords!: Table<IWordRecord, number>
  chapterRecords!: Table<IChapterRecord, number>
  reviewRecords!: Table<IReviewRecord, number>

  revisionDictRecords!: Table<IRevisionDictRecord, number>
  revisionWordRecords!: Table<IWordRecord, number>

  constructor() {
    super('RecordDB')
    this.version(1).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,errorCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
    })
    this.version(2).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
    })
    this.version(3).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
      reviewRecords: '++id,dict,createTime,isFinished',
    })
  }
}

export const db = new RecordDB()

db.wordRecords.mapToClass(WordRecord)
db.chapterRecords.mapToClass(ChapterRecord)
db.reviewRecords.mapToClass(ReviewRecord)

const saveKeptWords = () =>
  saveInterruptedWords((records) =>
    // Tabs that open at the same time all have these records. The first one saves them, and the others find them here.
    db.transaction('rw', db.wordRecords, async () => {
      const newRecords = new Map(records.map((record) => [getWordContent(record), record]))
      const saved = (await findSameRecords(records)) as SavedRecord[]
      for (const record of saved) {
        const content = getWordContent(record)
        const newer = newRecords.get(content)
        // The last mistake did not get into the database before the page closed.
        if (newer && newer.wrongCount > record.wrongCount) await db.wordRecords.put({ ...newer, id: record.id } as SavedRecord)
        newRecords.delete(content)
      }
      await db.wordRecords.bulkAdd(Array.from(newRecords.values()))
    }),
  )

function findSameRecords(records: IWordRecord[]) {
  const contents = new Set(records.map(getWordContent))
  return db.wordRecords
    .where('word')
    .anyOf(records.map(({ word }) => word))
    .filter((record) => contents.has(getWordContent(record)))
    .toArray()
}

// All queries wait for this, so that the error book and the review see these mistakes at once.
db.on('ready', saveKeptWords)

const lateMistakeListeners = new Set<() => void>()

watchInterruptedWords(async () => {
  await saveKeptWords()
  lateMistakeListeners.forEach((listener) => listener())
})

/** Calls `listener` when mistakes from a page that has just closed were saved after this page had opened. */
export function subscribeToLateMistakes(listener: () => void) {
  lateMistakeListeners.add(listener)
  return () => {
    lateMistakeListeners.delete(listener)
  }
}

/**
 * Takes back the mistakes that were kept when the page was hidden, because the word goes on. Its own record stays: the end
 * of the word changes that one.
 */
export async function takeBackInterruptedWord(record: IWordRecord, draft: WordDraft) {
  if (forgetInterruptedWord(record)) return
  try {
    const ownId = await draft.getId()
    const left = await db.transaction('rw', db.wordRecords, async () => {
      const saved = ((await findSameRecords([record])) as SavedRecord[]).find(({ id }) => id !== ownId)
      if (saved) await db.wordRecords.delete(saved.id)
      return saved ? countUpTo(db.wordRecords, readSavedEnds().words) : undefined
    })
    if (left !== undefined) noteRemaining({ words: left })
  } catch (error) {
    console.error('取回没打完的单词时出错：', error)
  }
}

export type SavedRecord = IWordRecord & { id: number }

/**
 * The words of the current practice. Each gives its id, or `undefined` when it was not saved. The state of the page gets
 * an id only with a later render, so it can miss the last ones when the chapter ends.
 */
let savedWords: { practiceId: number; ids: Promise<number | undefined>[] } = { practiceId: 0, ids: [] }

async function addChapterRecord(record: ChapterRecord, practiceId: number) {
  // Not after the last words: the user can go on or close the page before they are confirmed.
  const words = savedWords.practiceId === practiceId ? savedWords.ids.slice() : []
  const id = await db.chapterRecords.add(record)
  const wordIds = (await Promise.all(words)).filter((wordId): wordId is number => wordId !== undefined)
  const newIds = wordIds.filter((wordId) => !record.wordRecordIds.includes(wordId))
  if (newIds.length > 0) await db.chapterRecords.update(id, { wordRecordIds: [...record.wordRecordIds, ...newIds] })
}

export function useSaveChapterRecord() {
  const currentChapter = useAtomValue(currentChapterAtom)
  const isRevision = useAtomValue(isReviewModeAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const dictID = useAtomValue(currentDictIdAtom)

  const saveChapterRecord = useCallback(
    (typingState: TypingState) => {
      const {
        chapterData: { correctCount, wrongCount, userInputLogs, wordCount, words, wordRecordIds },
        timerData: { time },
        practiceId,
        isPhone,
      } = typingState
      const correctWordIndexes = userInputLogs.filter((log) => log.correctCount > 0 && log.wrongCount === 0).map((log) => log.index)

      const chapterRecord = new ChapterRecord(
        dictID,
        isMissedPractice ? MISSED_PRACTICE_CHAPTER : isRevision ? -1 : currentChapter,
        time,
        correctCount,
        wrongCount,
        wordCount,
        correctWordIndexes,
        words.length,
        wordRecordIds ?? [],
      )
      if (isPhone) chapterRecord.isPhone = true
      addChapterRecord(chapterRecord, practiceId).catch((error) => console.error('保存章节记录时出错：', error))
    },
    [currentChapter, dictID, isMissedPractice, isRevision],
  )

  return saveChapterRecord
}

export type WordKeyLogger = {
  letterTimeArray: number[]
  letterMistake: LetterMistakes
}

type WordResult = {
  word: string
  wrongCount: number
  letterTimeArray: number[]
  letterMistake: LetterMistakes
  isPeeked?: boolean
  dictation?: WordDictationType
  isListening?: boolean
  firstKeyTime?: number
}

/**
 * Makes the record of a word in the current dictionary. A word keeps the function from its start: the user can go on
 * to another dictionary before the word is saved, and its mistakes still belong to the first one.
 */
export function useCreateWordRecord() {
  const isRevision = useAtomValue(isReviewModeAtom)
  const isMissedPractice = useAtomValue(missedPracticeAtom) !== null
  const chapterReview = useAtomValue(chapterReviewAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const dictID = useAtomValue(currentDictIdAtom)

  const wordBookPractice = useAtomValue(wordBookPracticeAtom)

  return useCallback(
    ({
      word,
      wrongCount,
      letterTimeArray,
      letterMistake,
      isPeeked = false,
      dictation,
      isListening = false,
      firstKeyTime,
    }: WordResult): WordRecord => {
      const timing = []
      for (let i = 1; i < letterTimeArray.length; i++) {
        const diff = letterTimeArray[i] - letterTimeArray[i - 1]
        timing.push(diff)
      }

      // Practice of a word list, such as the word book, counts for the dictionary of the word, so mistakes
      // show up in its error book and review. Like a review, it has no chapter.
      const listWords = chapterReview?.words ?? (isPracticeListId(dictID) ? wordBookPractice.words : [])
      const sourceDict = listWords.find((item) => item.name === word)?.dict
      const wordRecord = new WordRecord(
        word,
        sourceDict ?? dictID,
        isMissedPractice ? MISSED_PRACTICE_CHAPTER : isRevision || sourceDict ? -1 : currentChapter,
        timing,
        wrongCount,
        letterMistake,
      )
      if (isPeeked) wordRecord.isPeeked = true
      if (dictation) wordRecord.dictation = dictation
      if (dictation && isListening) wordRecord.isListening = true
      if (firstKeyTime !== undefined) wordRecord.firstKeyTime = firstKeyTime
      return wordRecord
    },
    [chapterReview?.words, currentChapter, dictID, isMissedPractice, isRevision, wordBookPractice.words],
  )
}

export function useSaveWordRecord() {
  const dispatch = useContext(TypingDispatchContext)

  return useCallback(
    async (wordRecord: WordRecord, draft: WordDraft, practiceId: number) => {
      const saving = draft.finish(wordRecord).catch((error) => {
        console.error('保存单词记录时出错：', error)
        countFailedWord()
        return undefined
      })
      if (savedWords.practiceId !== practiceId) savedWords = { practiceId, ids: [] }
      savedWords.ids.push(saving)
      const id = await saving
      if (dispatch) {
        if (id !== undefined) dispatch({ type: TypingStateActionType.ADD_WORD_RECORD_ID, payload: { id, practiceId } })
        dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: false })
      }
    },
    [dispatch],
  )
}

export function useDeleteMistakes() {
  /**
   * Deletes the attempts with a mistake and returns them, also the ones from before the spelling of the word was
   * corrected. The others still count for the reviews and the statistics.
   */
  const deleteMistakes = useCallback(async (word: string, dict: string): Promise<IWordRecord[]> => {
    try {
      const deleted = await db.transaction('rw', db.wordRecords, async () => {
        const records = (await db.wordRecords
          .where('word')
          .anyOf(getAllNames(word))
          .filter((record) => record.wrongCount > 0 && record.dict === dict && getCurrentName(dict, record.word) === word)
          .toArray()) as SavedRecord[]
        await db.wordRecords.bulkDelete(records.map(({ id }) => id))
        return { records, left: await countUpTo(db.wordRecords, readSavedEnds().words) }
      })
      if (deleted.records.length > 0) noteRemaining({ words: deleted.left })
      return deleted.records
    } catch (error) {
      console.error(`删除单词记录时出错：`, error)
      showNotice(i18n.t('wordBook.saveFailed'))
      return []
    }
  }, [])

  /**
   * Puts back deleted records under their old ids, which chapter records refer to. A backup that another tab merged in
   * the meantime may have brought the same records, or taken an id for another record.
   */
  const restoreWordRecords = useCallback(
    (records: IWordRecord[]) =>
      db.transaction('rw', db.wordRecords, async () => {
        // Equal records are separate attempts, so each one needs a copy of its own.
        const restoredIds = new Set<number>()
        for (const record of records as SavedRecord[]) {
          let { id } = record
          const content = getWordContent(record)
          const copies = db.wordRecords.where({ word: record.word }).filter((other) => getWordContent(other) === content)
          const copy = ((await copies.toArray()) as SavedRecord[]).find((other) => !restoredIds.has(other.id))
          // The word was not finished when it was deleted, and has gone on since then.
          if (copy?.id === id) {
            restoredIds.add(id)
            continue
          }
          // Undoing the merge deletes the copy, and must not take this record with it.
          if (copy) await db.wordRecords.delete(copy.id)

          if (await db.wordRecords.get(id)) {
            // Right after the other record, so the order of the practice stays.
            const next = (await db.wordRecords.where(':id').above(id).first()) as { id: number } | undefined
            id = next ? (id + next.id) / 2 : id + 1
          }
          await db.wordRecords.add({ ...record, id } as SavedRecord)
          restoredIds.add(id)
        }
        noteRemaining({ words: await countUpTo(db.wordRecords, readSavedEnds().words) })
      }),
    [],
  )

  return { deleteMistakes, restoreWordRecords }
}
