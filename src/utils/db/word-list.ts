import { db } from '.'
import { getUTCUnixTimestamp } from '../index'
import { markRange } from '@/core/practice'
import type { Word } from '@/typings'
import { useLiveQuery } from 'dexie-react-hooks'

export const DEFAULT_WORD_LIST_NAME = '我的词单'

export type WordListItemKind = 'word' | 'text'

/** 文本条目捕获到的错误上下文 */
export interface IMistakeMeta {
  /** 来源名（文档标题） */
  source: string
  /** 文档 id（字符串形式） */
  documentId: string
  /** 被记录的次数 */
  count: number
}

export interface IWordList {
  id?: number
  name: string
  createTime: number
  updateTime: number
  /** 已完成的列表练习次数（用于活跃等级的周期出现） */
  practiceCount?: number
}

export interface IWordListItem {
  id?: number
  listId: number
  /** 单词名，同时作为去重与索引字段 */
  word: string
  /** 统一练习内容（Markdown 源）：单词条目为 `**word**`，文本条目为整句 */
  content: string
  kind: WordListItemKind
  /** 单词条目的词典快照（释义 / 音标）；文本条目可缺省 */
  data?: Word
  /** 来源词库 id，练习词单时用于恢复语言与发音设置 */
  dict: string
  /** 文本条目的错误上下文 */
  mistake?: IMistakeMeta
  createTime: number
  /** 活跃等级 0..4（列表练习统计） */
  level?: number
  /** 连续零错误完成次数 */
  streak?: number
  /** 零错误完成总次数 */
  correctCount?: number
  /** 生疏标记：有错误未被撤销 */
  rusty?: boolean
  lastPracticedAt?: number
}

function snapshotWord(word: Word): Word {
  return {
    name: word.name,
    trans: Array.isArray(word.trans) ? [...word.trans] : [],
    usphone: word.usphone ?? '',
    ukphone: word.ukphone ?? '',
    ...(word.notation ? { notation: word.notation } : {}),
  }
}

/** v1 的行没有 content / kind，读取时兜底，不做迁移写入 */
export function normalizeWordListItem(item: IWordListItem): IWordListItem {
  return {
    ...item,
    kind: item.kind ?? 'word',
    content: item.content ?? `**${item.word}**`,
  }
}

function normalizeName(name: string): string {
  const trimmed = name.trim()
  return (trimmed.length > 0 ? trimmed : DEFAULT_WORD_LIST_NAME).slice(0, 40)
}

export async function createWordList(name: string): Promise<number> {
  const now = getUTCUnixTimestamp()
  return db.wordLists.add({ name: normalizeName(name), createTime: now, updateTime: now })
}

export async function renameWordList(listId: number, name: string): Promise<void> {
  const listName = name.trim()
  if (!listName) return
  await db.wordLists.update(listId, { name: listName.slice(0, 40), updateTime: getUTCUnixTimestamp() })
}

export async function deleteWordList(listId: number): Promise<void> {
  await db.transaction('rw', db.wordLists, db.wordListItems, async () => {
    await db.wordListItems.where('listId').equals(listId).delete()
    await db.wordLists.delete(listId)
  })
}

/** 按名称取词单，没有则创建，用于「错题一键建单」这类重复操作 */
export async function getOrCreateWordListByName(name: string): Promise<number> {
  const listName = normalizeName(name)
  const existed = await db.wordLists.where('name').equals(listName).first()
  if (existed?.id !== undefined) return existed.id
  return createWordList(listName)
}

export async function addWordToWordList(listId: number, word: Word, dict: string): Promise<boolean> {
  const duplicated = await db.wordListItems.where('[listId+word]').equals([listId, word.name]).count()
  if (duplicated > 0) return false

  await db.wordListItems.add({
    listId,
    word: word.name,
    content: `**${word.name}**`,
    kind: 'word',
    data: snapshotWord(word),
    dict,
    createTime: getUTCUnixTimestamp(),
  })
  await db.wordLists.update(listId, { updateTime: getUTCUnixTimestamp() })
  return true
}

/** 批量加入词单，返回真正新增的数量，已存在的词会被跳过 */
export async function addWordsToWordList(listId: number, entries: Array<{ word: Word; dict: string }>): Promise<number> {
  const now = getUTCUnixTimestamp()
  let addedCount = 0

  await db.transaction('rw', db.wordListItems, db.wordLists, async () => {
    for (const entry of entries) {
      const duplicated = await db.wordListItems.where('[listId+word]').equals([listId, entry.word.name]).count()
      if (duplicated > 0) continue

      await db.wordListItems.add({
        listId,
        word: entry.word.name,
        content: `**${entry.word.name}**`,
        kind: 'word',
        data: snapshotWord(entry.word),
        dict: entry.dict,
        createTime: now,
      })
      addedCount += 1
    }

    if (addedCount > 0) {
      await db.wordLists.update(listId, { updateTime: now })
    }
  })

  return addedCount
}

export async function updateWordListItemStats(
  itemId: number,
  stats: { level?: number; streak?: number; correctCount?: number; rusty?: boolean; lastPracticedAt?: number },
): Promise<void> {
  await db.wordListItems.update(itemId, stats)
}

export async function removeWordFromWordList(listId: number, wordName: string): Promise<void> {
  await db.wordListItems.where('[listId+word]').equals([listId, wordName]).delete()
  await db.wordLists.update(listId, { updateTime: getUTCUnixTimestamp() })
}

export type MistakeCaptureInput = {
  listId: number
  word: string
  /** 出错的整句 */
  sentence: string
  /** 词在句子中的起止下标（不含尾随空格） */
  start: number
  end: number
  source: string
  documentId: string
}

export type MistakeCaptureResult = { status: 'created' | 'incremented'; count: number }

/**
 * 把一次错误捕获进指定列表。
 * - 按 [listId + word] 去重：命中则 count + 1，content 更新为最近一次；
 * - content 用字符偏移拼 `**`（markRange），避免 String.replace 命中同句里的另一个同名词。
 */
export async function captureMistake(input: MistakeCaptureInput): Promise<MistakeCaptureResult> {
  const now = getUTCUnixTimestamp()
  const content = markRange(input.sentence, input.start, input.end)
  const existed = await db.wordListItems.where('[listId+word]').equals([input.listId, input.word]).first()

  if (existed?.id !== undefined) {
    const count = (existed.mistake?.count ?? 0) + 1
    await db.wordListItems.update(existed.id, {
      kind: 'text',
      content,
      mistake: { source: input.source, documentId: input.documentId, count },
    })
    await db.wordLists.update(input.listId, { updateTime: now })
    return { status: 'incremented', count }
  }

  await db.wordListItems.add({
    listId: input.listId,
    word: input.word,
    content,
    kind: 'text',
    dict: '',
    mistake: { source: input.source, documentId: input.documentId, count: 1 },
    createTime: now,
  })
  await db.wordLists.update(input.listId, { updateTime: now })
  return { status: 'created', count: 1 }
}

export function useWordLists(): IWordList[] {
  const lists = useLiveQuery(() => db.wordLists.orderBy('createTime').toArray(), [])
  return lists ?? []
}

export function useWordListItems(listId: number | undefined): IWordListItem[] {
  const items = useLiveQuery(async () => {
    if (listId === undefined) return []
    const rows = await db.wordListItems.where('listId').equals(listId).toArray()
    return rows.map(normalizeWordListItem)
  }, [listId])
  return items ?? []
}

export function useWordListCounts(): Record<number, number> {
  const counts = useLiveQuery(async () => {
    const items = await db.wordListItems.toArray()
    const result: Record<number, number> = {}
    for (const item of items) {
      result[item.listId] = (result[item.listId] ?? 0) + 1
    }
    return result
  }, [])
  return counts ?? {}
}

/** 某个单词当前所在的词单 id 列表 */
export function useWordListIdsContaining(wordName: string | undefined): number[] {
  const listIds = useLiveQuery(async () => {
    if (!wordName) return []
    const items = await db.wordListItems.where('word').equals(wordName).toArray()
    return items.map((item) => item.listId)
  }, [wordName])
  return listIds ?? []
}

export type MistakeContentInput = {
  listId: number
  word: string
  /** 已经是「只高亮该词」的整句 Markdown */
  content: string
  /** 来源（Markdown 列表名） */
  source: string
  documentId: string
}

/** 直接写入已经生成好的内容（用于 MD 错题：单元上下文里只高亮该词） */
export async function captureMistakeContent(input: MistakeContentInput): Promise<{ status: 'created' | 'incremented'; count: number }> {
  const now = getUTCUnixTimestamp()
  const existed = await db.wordListItems.where('[listId+word]').equals([input.listId, input.word]).first()

  if (existed?.id !== undefined) {
    const count = (existed.mistake?.count ?? 0) + 1
    await db.wordListItems.update(existed.id, {
      content: input.content,
      mistake: { source: input.source, documentId: input.documentId, count },
    })
    await db.wordLists.update(input.listId, { updateTime: now })
    return { status: 'incremented', count }
  }

  await db.wordListItems.add({
    listId: input.listId,
    word: input.word,
    content: input.content,
    kind: 'text',
    dict: '',
    mistake: { source: input.source, documentId: input.documentId, count: 1 },
    createTime: now,
  })
  await db.wordLists.update(input.listId, { updateTime: now })
  return { status: 'created', count: 1 }
}

export type CsvWordListEntry = {
  name: string
  trans: string[]
  usphone: string
  ukphone: string
}

/** 用 CSV 解析结果新建一个词单 */
export async function importCsvWordList(listName: string, entries: CsvWordListEntry[]): Promise<number> {
  const listId = await createWordList(listName)
  const now = getUTCUnixTimestamp()

  await db.wordListItems.bulkAdd(
    entries.map((entry) => ({
      listId,
      word: entry.name,
      content: `**${entry.name}**`,
      kind: 'word' as const,
      data: { name: entry.name, trans: entry.trans, usphone: entry.usphone, ukphone: entry.ukphone },
      dict: '',
      createTime: now,
    })),
  )

  return listId
}
/** 手动添加一个单词到列表；已存在时返回 false */
export async function addWordNameToWordList(listId: number, wordName: string, trans: string[] = []): Promise<boolean> {
  const name = wordName.trim()
  if (!name) return false

  const duplicated = await db.wordListItems.where('[listId+word]').equals([listId, name]).count()
  if (duplicated > 0) return false

  const now = getUTCUnixTimestamp()
  await db.wordListItems.add({
    listId,
    word: name,
    content: `**${name}**`,
    kind: 'word',
    data: { name, trans, usphone: '', ukphone: '' },
    dict: '',
    createTime: now,
  })
  await db.wordLists.update(listId, { updateTime: now })
  return true
}

/** 把 CSV 条目追加到已有列表（跳过已存在的单词），返回新增数量 */
export async function appendCsvWordList(listId: number, entries: CsvWordListEntry[]): Promise<number> {
  const existing = await db.wordListItems.where('listId').equals(listId).toArray()
  const seen = new Set(existing.map((item) => item.word.toLowerCase()))
  const fresh = entries.filter((entry) => !seen.has(entry.name.toLowerCase()))
  if (fresh.length === 0) return 0

  const now = getUTCUnixTimestamp()
  await db.wordListItems.bulkAdd(
    fresh.map((entry) => ({
      listId,
      word: entry.name,
      content: `**${entry.name}**`,
      kind: 'word' as const,
      data: { name: entry.name, trans: entry.trans, usphone: entry.usphone, ukphone: entry.ukphone },
      dict: '',
      createTime: now,
    })),
  )
  await db.wordLists.update(listId, { updateTime: now })
  return fresh.length
}
