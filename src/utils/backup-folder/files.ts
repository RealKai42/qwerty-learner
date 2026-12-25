/** The manual backups have this start too, so a folder with one of them is found as well. */
const BACKUP_NAME = /^Qwerty-Learner-.+\.gz$/i

export const isBackupFileName = (name: string) => BACKUP_NAME.test(name)

/** Each browser writes a file of its own, so that no two of them ever overwrite each other. */
export const getFileName = (fileId: string) => `Qwerty-Learner-AutoSave-${fileId}.gz`

/**
 * Before the file is replaced, it is kept as an earlier version: one from about a week ago, and one from about a
 * month ago. Whatever goes wrong in the browser without being noticed, the folder never holds only the newest state.
 */
export const getEarlierName = (fileId: string, number: 1 | 2) => `Qwerty-Learner-AutoSave-${fileId}-earlier${number}.gz`
export const isEarlierName = (name: string) => /^Qwerty-Learner-AutoSave-.+-earlier[12]\.gz$/i.test(name)
/**
 * An earlier version moves on when it is this old, and when there was practice on this many days since. The days are
 * there for a computer with a wrong clock: its time alone could move both versions on within a few visits.
 */
export const EARLIER_AGES = { 1: 7 * 86_400_000, 2: 30 * 86_400_000 }
export const EARLIER_DAYS = { 1: 7, 2: 30 }

export const NOTE_NAME = '这是什么 - README.txt'
export const NOTE = `这个文件夹里是 Qwerty Learner 自动保存的练习记录。

请不要删除或改名这些 .gz 文件。名字里带 earlier 的是早些时候的版本，留作保险。清空浏览器、重装浏览器或换电脑之后，
打开 Qwerty Learner，在「设置 - 数据」里选「从文件夹找回」，再选中这个文件夹，记录就都回来了。

This folder holds your practice records, saved by Qwerty Learner.
Please keep the .gz files. The ones with "earlier" in the name are older versions, kept to be safe. To get the records back in a new browser, open Qwerty Learner,
go to Settings - Data, choose "Restore from a folder", and select this folder.
`

export type SaveRequest = {
  folder: FileSystemDirectoryHandle
  fileId: string
  /** What the file had at its end after the last write. Another file there is not ours to replace. */
  mark?: string
  /** For a new file, when the one in the folder is not the one that was written last. */
  spareId: string
  databaseName: string
  /** Whether the earlier versions are old enough to move on. One that is missing is made in any case. */
  isDue: { 1: boolean; 2: boolean }
  /** The fields of the backup beside the records, as JSON without the braces. */
  extras: string
}
export type SaveResponse =
  /** A sign of life, so that a write that hangs can be told from a long one. */
  { isAlive: true } | { fileId: string; size: number; mark: string; kept: { 1: boolean; 2: boolean } } | { error: string; message: string }
