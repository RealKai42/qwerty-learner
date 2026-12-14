import { db } from '.'
import { getUTCUnixTimestamp } from '../index'
import { useLiveQuery } from 'dexie-react-hooks'

/** 阅读模式的文章（导入即落库，保证捕获单元的索引稳定） */
export interface IReadingDocument {
  id?: number
  title: string
  /** 原始纯文本，换行已统一为 \n */
  text: string
  createTime: number
  updateTime: number
  lastReadTime?: number
}

const MAX_TITLE_LENGTH = 80
const FALLBACK_TITLE_LENGTH = 30

export function normalizeReadingTitle(title: string, text: string): string {
  const trimmed = title.trim()
  if (trimmed) return trimmed.slice(0, MAX_TITLE_LENGTH)

  const firstLine = text
    .split('\n')
    .map((line) => line.trim())
    .find((line) => line.length > 0)

  return (firstLine || '未命名文章').slice(0, FALLBACK_TITLE_LENGTH)
}

export function normalizeReadingText(text: string): string {
  return text.replace(/\r\n?/g, '\n')
}

export async function createReadingDocument(input: { title: string; text: string }): Promise<number> {
  const text = normalizeReadingText(input.text).trim()
  if (!text) throw new Error('文章内容不能为空')

  const now = getUTCUnixTimestamp()
  return db.readingDocuments.add({
    title: normalizeReadingTitle(input.title, text),
    text,
    createTime: now,
    updateTime: now,
  })
}

export async function renameReadingDocument(id: number, title: string): Promise<void> {
  const document = await db.readingDocuments.get(id)
  if (!document) return
  await db.readingDocuments.update(id, {
    title: normalizeReadingTitle(title, document.text),
    updateTime: getUTCUnixTimestamp(),
  })
}

export async function deleteReadingDocument(id: number): Promise<void> {
  // 捕获单元里保存了句子快照与文章标题，删除文章不影响已收集的内容
  await db.readingDocuments.delete(id)
}

export async function touchReadingDocument(id: number): Promise<void> {
  await db.readingDocuments.update(id, { lastReadTime: getUTCUnixTimestamp() })
}

export function useReadingDocuments(): IReadingDocument[] {
  const documents = useLiveQuery(() => db.readingDocuments.orderBy('createTime').reverse().toArray(), [])
  return documents ?? []
}

export function useReadingDocument(id: number | undefined): IReadingDocument | undefined {
  return useLiveQuery<IReadingDocument | undefined>(
    () => (id === undefined ? Promise.resolve(undefined) : db.readingDocuments.get(id)),
    [id],
  )
}
