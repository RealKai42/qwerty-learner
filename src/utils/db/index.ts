import type { IMarkdownList, IMarkdownUnit } from './markdown-list'
import type { IReadingDocument } from './reading-document'
import type { IChapterRecord, IReviewRecord, IRevisionDictRecord, IWordRecord, LetterMistakes } from './record'
import { ChapterRecord, ReviewRecord, WordRecord } from './record'
import type { ITextDocument } from './text-document'
import type { IWordList, IWordListItem } from './word-list'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import type { TypingState } from '@/pages/Typing/store/type'
import { currentChapterAtom, currentDictIdAtom, isMarkdownPracticeAtom, isReviewModeAtom } from '@/store'
import { extractPracticeWords, parseUnitTranslation } from '@/utils/markdown/parser'
import type { Table } from 'dexie'
import Dexie from 'dexie'
import { useAtomValue } from 'jotai'
import { useCallback, useContext } from 'react'

export interface IMigrationBackup {
  id?: number
  version: number
  createTime: number
  /** JSON：迁移前的旧表快照 */
  data: string
}

class RecordDB extends Dexie {
  wordRecords!: Table<IWordRecord, number>
  chapterRecords!: Table<IChapterRecord, number>
  reviewRecords!: Table<IReviewRecord, number>
  wordLists!: Table<IWordList, number>
  wordListItems!: Table<IWordListItem, number>
  markdownLists!: Table<IMarkdownList, number>
  markdownUnits!: Table<IMarkdownUnit, number>
  textDocuments!: Table<ITextDocument, number>
  readingDocuments!: Table<IReadingDocument, number>
  migrationBackups!: Table<IMigrationBackup, number>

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
    this.version(4).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
      reviewRecords: '++id,dict,createTime,isFinished',
      wordLists: '++id,name,createTime',
      wordListItems: '++id,listId,word,dict,createTime,[listId+word]',
    })
    this.version(5).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
      reviewRecords: '++id,dict,createTime,isFinished',
      wordLists: '++id,name,createTime',
      wordListItems: '++id,listId,word,dict,createTime,[listId+word]',
      markdownLists: '++id,name,createTime',
      markdownUnits: '++id,listId,index,[listId+index]',
    })
    this.version(6).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
      reviewRecords: '++id,dict,createTime,isFinished',
      wordLists: '++id,name,createTime',
      wordListItems: '++id,listId,word,dict,createTime,[listId+word]',
      markdownLists: '++id,name,createTime',
      markdownUnits: '++id,listId,index,[listId+index]',
      textDocuments: '++id,createTime',
    })
    this.version(7).stores({
      wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
      chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
      reviewRecords: '++id,dict,createTime,isFinished',
      wordLists: '++id,name,createTime',
      wordListItems: '++id,listId,word,dict,createTime,[listId+word]',
      markdownLists: '++id,name,createTime',
      markdownUnits: '++id,listId,index,[listId+index]',
      textDocuments: '++id,createTime',
      readingDocuments: '++id,createTime',
    })
    this.version(8)
      .stores({
        wordRecords: '++id,word,timeStamp,dict,chapter,wrongCount,[dict+chapter]',
        chapterRecords: '++id,timeStamp,dict,chapter,time,[dict+chapter]',
        reviewRecords: '++id,dict,createTime,isFinished',
        wordLists: '++id,name,createTime,kind,sourceId',
        wordListItems: '++id,listId,word,dict,createTime,kind,order,[listId+word],[listId+order]',
        markdownLists: '++id,name,createTime',
        markdownUnits: '++id,listId,index,[listId+index]',
        textDocuments: '++id,createTime',
        readingDocuments: '++id,createTime',
        migrationBackups: '++id,version,createTime',
      })
      .upgrade(async (tx) => {
        const oldWordLists = (await tx.table('wordLists').toArray()) as IWordList[]
        const oldWordItems = (await tx.table('wordListItems').toArray()) as IWordListItem[]
        const oldMdLists = (await tx.table('markdownLists').toArray()) as IMarkdownList[]
        const oldMdUnits = (await tx.table('markdownUnits').toArray()) as IMarkdownUnit[]

        await tx.table('migrationBackups').add({
          version: 8,
          createTime: Date.now(),
          data: JSON.stringify({
            wordLists: oldWordLists,
            wordListItems: oldWordItems,
            markdownLists: oldMdLists,
            markdownUnits: oldMdUnits,
          }),
        })

        for (const list of oldWordLists) {
          if (list.id === undefined) continue
          await tx.table('wordLists').update(list.id, { kind: list.kind ?? 'word' })
        }

        const orderByList = new Map<number, number>()
        for (const item of oldWordItems) {
          if (item.id === undefined) continue
          const order = orderByList.get(item.listId) ?? 0
          orderByList.set(item.listId, order + 1)
          await tx.table('wordListItems').update(item.id, {
            kind: item.kind ?? 'word',
            tokens: item.tokens ?? [item.word],
            order: item.order ?? order,
          })
        }

        for (const mdList of oldMdLists) {
          if (mdList.id === undefined) continue
          const listId = await tx.table('wordLists').add({
            name: mdList.name,
            createTime: mdList.createTime,
            updateTime: mdList.updateTime,
            kind: 'markdown',
            sourceId: mdList.id,
            practiceCount: 0,
          })
          const units = oldMdUnits.filter((unit) => unit.listId === mdList.id).sort((left, right) => left.index - right.index)

          for (const unit of units) {
            const words = unit.words?.length > 0 ? unit.words : extractPracticeWords(unit.source).words
            const parsed = parseUnitTranslation(unit.source)
            await tx.table('wordListItems').add({
              listId,
              word: words.join(' · '),
              tokens: words,
              order: unit.index,
              content: unit.source,
              kind: 'markdown',
              markdown: {
                translation: parsed.translation,
                redirects: parsed.redirects,
                ...(unit.meta ? { meta: unit.meta } : {}),
              },
              dict: '',
              createTime: mdList.createTime,
              level: 0,
              streak: 0,
              correctCount: 0,
              rusty: false,
            })
          }
        }
      })
  }
}

export const db = new RecordDB()

db.wordRecords.mapToClass(WordRecord)
db.chapterRecords.mapToClass(ChapterRecord)
db.reviewRecords.mapToClass(ReviewRecord)

export function useSaveChapterRecord() {
  const currentChapter = useAtomValue(currentChapterAtom)
  const isRevision = useAtomValue(isReviewModeAtom)
  const dictID = useAtomValue(currentDictIdAtom)

  const saveChapterRecord = useCallback(
    (typingState: TypingState) => {
      const {
        chapterData: { correctCount, wrongCount, userInputLogs, wordCount, words, wordRecordIds },
        timerData: { time },
      } = typingState
      const correctWordIndexes = userInputLogs.filter((log) => log.correctCount > 0 && log.wrongCount === 0).map((log) => log.index)

      const chapterRecord = new ChapterRecord(
        dictID,
        isRevision ? -1 : currentChapter,
        time,
        correctCount,
        wrongCount,
        wordCount,
        correctWordIndexes,
        words.length,
        wordRecordIds ?? [],
      )
      db.chapterRecords.add(chapterRecord)
    },
    [currentChapter, dictID, isRevision],
  )

  return saveChapterRecord
}

export type WordKeyLogger = {
  letterTimeArray: number[]
  letterMistake: LetterMistakes
}

export function useSaveWordRecord() {
  const isRevision = useAtomValue(isReviewModeAtom)
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const dictID = useAtomValue(currentDictIdAtom)

  const { dispatch } = useContext(TypingContext) ?? {}

  const saveWordRecord = useCallback(
    async ({
      word,
      wrongCount,
      letterTimeArray,
      letterMistake,
    }: {
      word: string
      wrongCount: number
      letterTimeArray: number[]
      letterMistake: LetterMistakes
    }) => {
      // MD 练习的错题改为写入列表（见 Word 组件），不再写原版错题记录
      if (isMarkdownPractice) return

      const timing = []
      for (let i = 1; i < letterTimeArray.length; i++) {
        const diff = letterTimeArray[i] - letterTimeArray[i - 1]
        timing.push(diff)
      }

      const wordRecord = new WordRecord(word, dictID, isRevision ? -1 : currentChapter, timing, wrongCount, letterMistake)

      let dbID = -1
      try {
        dbID = await db.wordRecords.add(wordRecord)
      } catch (e) {
        console.error(e)
      }
      if (dispatch) {
        dbID > 0 && dispatch({ type: TypingStateActionType.ADD_WORD_RECORD_ID, payload: dbID })
        dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: false })
      }

      return dbID
    },
    [currentChapter, dictID, dispatch, isMarkdownPractice, isRevision],
  )

  return saveWordRecord
}

export function useDeleteWordRecord() {
  const deleteWordRecord = useCallback(async (word: string, dict: string) => {
    try {
      const deletedCount = await db.wordRecords.where({ word, dict }).delete()
      return deletedCount
    } catch (error) {
      console.error(`删除单词记录时出错：`, error)
    }
  }, [])

  return { deleteWordRecord }
}
