import { buildReadingContext, splitParagraphs } from '@/core/reading'
import { getUTCUnixTimestamp } from '@/utils'
import { db } from '@/utils/db'
import type { ICapturedWordMeta, IMarkdownUnit } from '@/utils/db/markdown-list'
import type { IReadingDocument } from '@/utils/db/reading-document'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'

export const DEFAULT_READING_LIST_NAME = '阅读生词'

export interface CaptureReadingWordInput {
  document: IReadingDocument
  paragraphIndex: number
  sentenceIndex: number
  /** 原形，保留大小写与词形 */
  word: string
  /** 该词在本句中的第几次出现（从 0 开始） */
  occurrence: number
  /** 目标 Markdown 列表；缺省时写入/创建「阅读生词」 */
  listId?: number
}

export interface CaptureReadingWordResult {
  status: 'added' | 'duplicate'
  listId: number
  listName: string
  unitId?: number
}

/** 找到同名 Markdown 列表，没有就新建一个空列表 */
export async function getOrCreateReadingList(name = DEFAULT_READING_LIST_NAME): Promise<number> {
  const existing = await db.markdownLists.where('name').equals(name).first()
  if (existing?.id !== undefined) return existing.id

  const now = getUTCUnixTimestamp()
  return db.markdownLists.add({ name, createTime: now, updateTime: now, unitCount: 0, wordCount: 0 })
}

/**
 * 把「单词 + 上下文」写成一条 Markdown 单元。
 * 上下文由 buildReadingContext 生成（带 `**词**`），meta 里保存索引。
 */
export async function captureReadingWord(input: CaptureReadingWordInput): Promise<CaptureReadingWordResult> {
  if (input.document.id === undefined) throw new Error('文章尚未保存')

  const paragraphs = splitParagraphs(input.document.text)
  const context = buildReadingContext(paragraphs, {
    paragraphIndex: input.paragraphIndex,
    sentenceIndex: input.sentenceIndex,
    word: input.word,
    occurrence: input.occurrence,
  })
  if (!context) throw new Error('找不到单词所在的句子')
  if (!context.source.includes('**')) throw new Error('所选短语不在同一句内，暂不能加入列表')

  const listId = input.listId ?? (await getOrCreateReadingList())
  const list = await db.markdownLists.get(listId)
  if (!list) throw new Error('目标列表不存在')

  const meta: ICapturedWordMeta = {
    documentId: input.document.id,
    documentTitle: input.document.title,
    word: input.word,
    paragraphIndex: input.paragraphIndex,
    sentenceIndex: input.sentenceIndex,
    occurrence: input.occurrence,
    sentence: context.sentence,
  }

  const units = await db.markdownUnits.where('listId').equals(listId).toArray()
  const duplicate = units.find((unit) => isSameCapture(unit.meta, meta))
  if (duplicate?.id !== undefined) {
    return { status: 'duplicate', listId, listName: list.name, unitId: duplicate.id }
  }

  const nextIndex = units.reduce((max, unit) => Math.max(max, unit.index), -1) + 1

  const unitId = await db.transaction('rw', db.markdownLists, db.markdownUnits, async () => {
    const id = await db.markdownUnits.add({
      listId,
      index: nextIndex,
      source: context.source,
      words: [input.word],
      meta,
    })
    await db.markdownLists.update(listId, {
      unitCount: (list.unitCount ?? 0) + 1,
      wordCount: (list.wordCount ?? 0) + 1,
      updateTime: getUTCUnixTimestamp(),
    })
    return id
  })

  return { status: 'added', listId, listName: list.name, unitId }
}

function isSameCapture(left: ICapturedWordMeta | undefined, right: ICapturedWordMeta): boolean {
  return (
    left !== undefined &&
    left.documentId === right.documentId &&
    left.paragraphIndex === right.paragraphIndex &&
    left.sentenceIndex === right.sentenceIndex &&
    left.occurrence === right.occurrence &&
    left.word === right.word
  )
}

/** 用于在阅读视图里标记「已捕获」 */
export function captureKeyOf(paragraphIndex: number, sentenceIndex: number, occurrence: number, word: string): string {
  return `${paragraphIndex}:${sentenceIndex}:${occurrence}:${word}`
}

export function captureKey(meta: ICapturedWordMeta): string {
  return captureKeyOf(meta.paragraphIndex, meta.sentenceIndex, meta.occurrence, meta.word)
}

export function useCapturedWordKeys(documentId: number | undefined): Set<string> {
  const units = useLiveQuery(
    () =>
      documentId === undefined
        ? Promise.resolve<IMarkdownUnit[]>([])
        : db.markdownUnits.filter((unit) => unit.meta?.documentId === documentId).toArray(),
    [documentId],
  )

  return useMemo(() => {
    const keys = new Set<string>()
    for (const unit of units ?? []) {
      if (unit.meta) keys.add(captureKey(unit.meta))
    }
    return keys
  }, [units])
}
