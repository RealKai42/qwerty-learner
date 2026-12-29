import { backupInfoAtom } from '@/store/backupInfoAtom'
import { clueGuessRoundsAtom, readRounds } from '@/store/clueGuessAtom'
import { folderStateAtom, initFolderBackup, isFolderSupported, requestSave } from '@/utils/backup-folder'
import { downloadBackupIfDue } from '@/utils/backup-folder/autoDownload'
import { db } from '@/utils/db'
import { articleDB } from '@/utils/db/articles'
import { cardDB } from '@/utils/db/cards'
import { customDictDB } from '@/utils/db/custom-dict-db'
import { knownWordsDB } from '@/utils/db/known-words'
import { sentenceDB } from '@/utils/db/sentences'
import { wordBookDB } from '@/utils/db/word-book'
import { liveQuery } from 'dexie'
import { getDefaultStore, useAtomValue } from 'jotai'
import { useEffect } from 'react'

/** After a chapter, the file follows soon. Other changes can wait, because they come one after the other. */
const DELAY_AFTER_CHAPTER = 1500
const DELAY_AFTER_OTHERS = 60_000

/** Watches the records, and has them saved outside of the browser when the user has set that up. Shows nothing. */
export default function AutoSaveWatcher() {
  const isFolderOn = useAtomValue(folderStateAtom).status !== 'off'
  const isDownloadOn = !!useAtomValue(backupInfoAtom).isAutoDownload && !isFolderSupported()

  useEffect(() => {
    initFolderBackup()
  }, [])

  useEffect(() => {
    if (!isFolderOn && !isDownloadOn) return
    let last: { chapters: number; sentences: string; cards: number; ownDicts: string; others: string } | undefined
    const subscription = liveQuery(async () => {
      const [chapters, ownDicts, sentences, articleSentences, cards, ...others] = await Promise.all([
        db.chapterRecords.count(),
        // The note of the last change, by any tab. A corrected word changes no count.
        customDictDB.changes.get('last').catch(() => undefined),
        sentenceDB.records.count().catch(() => 0),
        articleDB.records.count().catch(() => 0),
        cardDB.records.count().catch(() => 0),
        db.wordRecords.count(),
        db.reviewRecords.count(),
        wordBookDB.words.count().catch(() => 0),
        knownWordsDB.words.count().catch(() => 0),
        articleDB.texts.count().catch(() => 0),
        // The last word is written at its first mistake and changed when it is done.
        db.wordRecords
          .toCollection()
          .last()
          .then((record) => JSON.stringify(record)),
      ])
      return {
        chapters,
        sentences: `${sentences},${articleSentences}`,
        cards,
        ownDicts: ownDicts?.note ?? '',
        others: others.join(','),
      }
    }).subscribe({
      next: (current) => {
        const isChapterNew = last !== undefined && current.chapters !== last.chapters
        const isSentenceNew = last !== undefined && current.sentences !== last.sentences
        const isCardNew = last !== undefined && current.cards !== last.cards
        const isOtherNew = last !== undefined && current.others !== last.others
        // A dictionary that the user has just made or corrected is saved as soon as a finished chapter.
        const isOwnDictNew = last !== undefined && current.ownDicts !== last.ownDicts
        last = current
        if (!isChapterNew && !isSentenceNew && !isCardNew && !isOtherNew && !isOwnDictNew) return
        if (isFolderOn) requestSave(isChapterNew || isOwnDictNew ? DELAY_AFTER_CHAPTER : DELAY_AFTER_OTHERS)
        // Not in the middle of a word or a sentence: the browser may ask about the download.
        else if (isChapterNew || isSentenceNew || isCardNew) downloadBackupIfDue()
      },
      error: (error) => console.error('Failed to watch the records:', error),
    })
    return () => subscription.unsubscribe()
  }, [isFolderOn, isDownloadOn])

  // The guessed words are not in a database.
  useEffect(() => {
    if (!isFolderOn && !isDownloadOn) return
    let last = JSON.stringify(readRounds())
    return getDefaultStore().sub(clueGuessRoundsAtom, () => {
      const current = JSON.stringify(readRounds())
      if (current === last) return
      last = current
      if (isFolderOn) requestSave(DELAY_AFTER_OTHERS)
      // The answer is on show until the user goes on.
      else downloadBackupIfDue()
    })
  }, [isFolderOn, isDownloadOn])

  return null
}
