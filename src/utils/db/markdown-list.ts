import { db } from '.'
import { getUTCUnixTimestamp } from '../index'
import type { MdReadMode, ParsedMarkdownUnit } from '@/utils/markdown/parser'
import { useLiveQuery } from 'dexie-react-hooks'

export interface IMarkdownList {
  id?: number
  name: string
  createTime: number
  updateTime: number
  /** 有练习词的单元数 */
  unitCount: number
  /** 练习词总数 */
  wordCount: number
  /** 从旧 markdownLists 迁移时的原 id */
  sourceId?: number
}

/** 阅读模式捕获时写入的索引（普通 Markdown 单元没有这个字段） */
export interface ICapturedWordMeta {
  documentId: number
  documentTitle: string
  /** 原形，不做词形还原、不改大小写 */
  word: string
  paragraphIndex: number
  sentenceIndex: number
  /** 该词在本句中的第几次出现（从 0 开始） */
  occurrence: number
  /** 捕获时的整句快照 */
  sentence: string
}

export interface IMarkdownUnit {
  id?: number
  listId: number
  /** 单元在词单内的顺序，从 0 开始 */
  index: number
  /** 单元原始 markdown 源码 */
  source: string
  /** 单元内的练习词（加粗内容） */
  words: string[]
  /** 单元默认朗读范围 */
  readMode?: MdReadMode
  /** 阅读模式捕获的上下文索引；普通单元为 undefined */
  meta?: ICapturedWordMeta
  /** 周期/等级（列表练习） */
  level?: number
  streak?: number
  correctCount?: number
  rusty?: boolean
  mastered?: boolean
  autoLevelDisabled?: boolean
}

function normalizeName(name: string): string {
  const trimmed = name.trim()
  return (trimmed.length > 0 ? trimmed : 'Markdown 练习').slice(0, 60)
}

/** 只保存有练习词的单元 */
export async function createMarkdownList(name: string, units: ParsedMarkdownUnit[]): Promise<number> {
  const practiceUnits = units.filter((unit) => unit.words.length > 0)
  if (practiceUnits.length === 0) {
    throw new Error('没有解析到可练习的加粗单词')
  }

  const now = getUTCUnixTimestamp()

  return db.transaction('rw', db.markdownLists, db.markdownUnits, async () => {
    const listId = await db.markdownLists.add({
      name: normalizeName(name),
      createTime: now,
      updateTime: now,
      unitCount: practiceUnits.length,
      wordCount: practiceUnits.reduce((sum, unit) => sum + unit.words.length, 0),
    })

    await db.markdownUnits.bulkAdd(
      practiceUnits.map((unit, index) => ({
        listId,
        index,
        source: unit.source,
        words: unit.words,
      })),
    )

    return listId
  })
}

export async function renameMarkdownList(listId: number, name: string): Promise<void> {
  await db.markdownLists.update(listId, { name: normalizeName(name), updateTime: getUTCUnixTimestamp() })
}

export async function deleteMarkdownList(listId: number): Promise<void> {
  await db.transaction('rw', db.markdownLists, db.markdownUnits, async () => {
    await db.markdownUnits.where('listId').equals(listId).delete()
    await db.markdownLists.delete(listId)
  })
}

export function useMarkdownLists(): IMarkdownList[] {
  const lists = useLiveQuery(() => db.markdownLists.orderBy('createTime').reverse().toArray(), [])
  return lists ?? []
}

export function useMarkdownUnits(listId: number | undefined): IMarkdownUnit[] {
  const units = useLiveQuery(
    () => (listId === undefined ? Promise.resolve<IMarkdownUnit[]>([]) : db.markdownUnits.where('listId').equals(listId).sortBy('index')),
    [listId],
  )
  return units ?? []
}
