import { backupInfoAtom } from '@/store/backupInfoAtom'
import { folderStateAtom, initFolderBackup, isFolderSupported, requestSave } from '@/utils/backup-folder'
import { downloadBackupIfDue } from '@/utils/backup-folder/autoDownload'
import { db } from '@/utils/db'
import { articleDB } from '@/utils/db/articles'
import { customDictDB, subscribeToCustomDicts } from '@/utils/db/custom-dict-db'
import { knownWordsDB } from '@/utils/db/known-words'
import { sentenceDB } from '@/utils/db/sentences'
import { wordBookDB } from '@/utils/db/word-book'
import { liveQuery } from 'dexie'
import { useAtomValue } from 'jotai'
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
    let last: { chapters: number; ownDicts: string; others: string } | undefined
    const subscription = liveQuery(async () => {
      const [chapters, ownDicts, ownWords, ...others] = await Promise.all([
        db.chapterRecords.count(),
        customDictDB.dicts.count().catch(() => 0),
        customDictDB.words.count().catch(() => 0),
        db.wordRecords.count(),
        db.reviewRecords.count(),
        sentenceDB.records.count().catch(() => 0),
        wordBookDB.words.count().catch(() => 0),
        knownWordsDB.words.count().catch(() => 0),
        articleDB.records.count().catch(() => 0),
        articleDB.texts.count().catch(() => 0),
        // The last word is written at its first mistake and changed when it is done.
        db.wordRecords
          .toCollection()
          .last()
          .then((record) => JSON.stringify(record)),
      ])
      // What another tab adds. A word that is corrected changes no count: the tab that does it is told below.
      return { chapters, ownDicts: `${ownDicts},${ownWords}`, others: others.join(',') }
    }).subscribe({
      next: (current) => {
        const isChapterNew = last !== undefined && current.chapters !== last.chapters
        const isOtherNew = last !== undefined && current.others !== last.others
        // A dictionary that the user has just made or corrected is saved as soon as a finished chapter.
        const isOwnDictNew = last !== undefined && current.ownDicts !== last.ownDicts
        last = current
        if (!isChapterNew && !isOtherNew && !isOwnDictNew) return
        if (isFolderOn) requestSave(isChapterNew || isOwnDictNew ? DELAY_AFTER_CHAPTER : DELAY_AFTER_OTHERS)
        // Not in the middle of a word: the browser may ask about the download.
        else if (isChapterNew) downloadBackupIfDue()
      },
      error: (error) => console.error('Failed to watch the records:', error),
    })
    // Whether there is anything new is looked up before the write, so the note at the start of the site costs little.
    const unsubscribe = isFolderOn ? subscribeToCustomDicts(() => requestSave(DELAY_AFTER_CHAPTER)) : undefined
    return () => {
      subscription.unsubscribe()
      unsubscribe?.()
    }
  }, [isFolderOn, isDownloadOn])

  return null
}
