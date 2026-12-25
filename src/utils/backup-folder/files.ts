/** The manual backups have this start too, so a folder with one of them is found as well. */
const BACKUP_NAME = /^Qwerty-Learner-.+\.gz$/i

export const isBackupFileName = (name: string) => BACKUP_NAME.test(name)

/** Each browser writes a file of its own, so that no two of them ever overwrite each other. */
export const getFileName = (fileId: string) => `Qwerty-Learner-AutoSave-${fileId}.gz`

export const NOTE_NAME = '这是什么 - README.txt'
export const NOTE = `这个文件夹里是 Qwerty Learner 自动保存的练习记录。

请不要删除或改名这些 .gz 文件。清空浏览器、重装浏览器或换电脑之后，
打开 Qwerty Learner，在「设置 - 数据」里选「从文件夹找回」，再选中这个文件夹，记录就都回来了。

This folder holds your practice records, saved by Qwerty Learner.
Please keep the .gz files. To get the records back in a new browser, open Qwerty Learner,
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
  /** The fields of the backup beside the records, as JSON without the braces. */
  extras: string
}
export type SaveResponse =
  /** A sign of life, so that a write that hangs can be told from a long one. */
  { isAlive: true } | { fileId: string; size: number; mark: string } | { error: string; message: string }
