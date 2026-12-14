import { db } from '.'
import { getUTCUnixTimestamp } from '../index'
import { useLiveQuery } from 'dexie-react-hooks'

export interface ITextDocument {
  id?: number
  /** 显示名；为空时用正文首行兜底 */
  title: string
  /** 原始文本（未切分） */
  text: string
  sentenceCount: number
  /** 与切句结果一一对应的译文（约定模式 `//` 导入）；普通文本为 undefined */
  translations?: string[]
  createTime: number
  updateTime: number
}

function normalizeTitle(title: string, text: string): string {
  const trimmed = title.trim()
  if (trimmed) return trimmed.slice(0, 60)

  const firstLine = text.trim().split('\n')[0] || ''
  return (firstLine || '未命名文本').slice(0, 30)
}

/** 开始练习时总是落库，保证错题条目有稳定的 documentId */
export async function createTextDocument(input: {
  title?: string
  text: string
  sentenceCount: number
  translations?: string[]
}): Promise<number> {
  const now = getUTCUnixTimestamp()

  return db.textDocuments.add({
    title: normalizeTitle(input.title ?? '', input.text),
    text: input.text,
    sentenceCount: input.sentenceCount,
    ...(input.translations && input.translations.length > 0 ? { translations: input.translations } : {}),
    createTime: now,
    updateTime: now,
  })
}

export async function deleteTextDocument(id: number): Promise<void> {
  await db.textDocuments.delete(id)
}

export function useTextDocuments(): ITextDocument[] {
  const documents = useLiveQuery(() => db.textDocuments.orderBy('createTime').reverse().toArray(), [])
  return documents ?? []
}
