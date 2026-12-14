import { db } from '.'
import { getUTCUnixTimestamp } from '../index'
import type { ICapturedWordMeta, IMarkdownList, IMarkdownUnit } from './markdown-list'
import { markRange } from '@/core/practice'
import type { PracticeStatsMode } from '@/core/practice/level'
import { lookupGlobalTrans } from '@/core/translation/global-dictionary'
import type { Word } from '@/typings'
import type { MdReadMode, ParsedMarkdownUnit } from '@/utils/markdown/parser'
import { parseUnitTranslation } from '@/utils/markdown/parser'
import { normalizeWordTrans } from '@/utils/word-trans'
import { useLiveQuery } from 'dexie-react-hooks'

export const DEFAULT_WORD_LIST_NAME = '我的词单'

export type WordListItemKind = 'word' | 'text' | 'markdown'

/** Markdown 条目的解析结果；source 仍完整保存在 content */
export interface IMarkdownItemData {
  translation: string | null
  translations?: string[]
  redirects: Record<string, string>
  readMode?: MdReadMode
  meta?: ICapturedWordMeta
}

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
  /** 已完成的打字练习次数（用于活跃等级的周期出现） */
  practiceCount?: number
  /** 已完成的默写练习次数 */
  dictationPracticeCount?: number
  /** 列表类型；旧数据缺省视为 word */
  kind?: 'word' | 'markdown'
  /** 从旧 markdownLists 迁移时的原 id */
  sourceId?: number
  /** 默认内容包中的稳定标识；普通列表为空 */
  builtinKey?: string
}

export interface IWordListItem {
  id?: number
  listId: number
  /** 单词名，同时作为去重与索引字段 */
  word: string
  /** 统一练习内容（Markdown 源）：单词条目为 `**word**`，文本条目为整句 */
  content: string
  kind: WordListItemKind
  /** 真实 token；词单 [word]，Markdown 单元为加粗词 */
  tokens?: string[]
  /** 列表内顺序；旧数据缺省时按 id */
  order?: number
  /** 单词条目的词典快照（释义 / 音标）；文本条目可缺省 */
  data?: Word
  /** Markdown 条目的解析结果；完整 source 在 content */
  markdown?: IMarkdownItemData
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
  /** 用户手动标记为永久掌握，不再进入列表练习 */
  mastered?: boolean
  masteredAt?: number
  /** 关闭自动熟练度（打字） */
  autoLevelDisabled?: boolean
  lastPracticedAt?: number
  /** 默写模式的活跃等级 0..4 */
  dictationLevel?: number
  dictationStreak?: number
  dictationCorrectCount?: number
  dictationRusty?: boolean
  dictationMastered?: boolean
  dictationMasteredAt?: number
  /** 关闭自动熟练度（默写） */
  dictationAutoLevelDisabled?: boolean
  dictationLastPracticedAt?: number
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
    tokens: item.tokens ?? [item.word],
    order: item.order,
  }
}

/** 列表内下一个排序号 */
async function nextOrder(listId: number): Promise<number> {
  const items = await db.wordListItems.where('listId').equals(listId).toArray()
  return items.reduce((max, item) => Math.max(max, item.order ?? 0), -1) + 1
}

function normalizeName(name: string): string {
  const trimmed = name.trim()
  return (trimmed.length > 0 ? trimmed : DEFAULT_WORD_LIST_NAME).slice(0, 40)
}

export async function createWordList(name: string): Promise<number> {
  const now = getUTCUnixTimestamp()
  return db.wordLists.add({ name: normalizeName(name), createTime: now, updateTime: now, kind: 'word' })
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

  const data = snapshotWord(word)
  if (data.trans.length === 0) data.trans = await lookupGlobalTrans(word.name)

  await db.wordListItems.add({
    listId,
    word: word.name,
    tokens: [word.name],
    order: await nextOrder(listId),
    content: `**${word.name}**`,
    kind: 'word',
    data,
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
    let order = await nextOrder(listId)
    for (const entry of entries) {
      const duplicated = await db.wordListItems.where('[listId+word]').equals([listId, entry.word.name]).count()
      if (duplicated > 0) continue

      await db.wordListItems.add({
        listId,
        word: entry.word.name,
        tokens: [entry.word.name],
        order,
        content: `**${entry.word.name}**`,
        kind: 'word',
        data: snapshotWord(entry.word),
        dict: entry.dict,
        createTime: now,
      })
      order += 1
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
  stats: {
    level?: number
    streak?: number
    correctCount?: number
    rusty?: boolean
    mastered?: boolean
    masteredAt?: number
    autoLevelDisabled?: boolean
    lastPracticedAt?: number
    dictationLevel?: number
    dictationStreak?: number
    dictationCorrectCount?: number
    dictationRusty?: boolean
    dictationMastered?: boolean
    dictationMasteredAt?: number
    dictationAutoLevelDisabled?: boolean
    dictationLastPracticedAt?: number
  },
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
    tokens: [input.word],
    order: await nextOrder(input.listId),
    content,
    kind: 'text',
    data: { name: input.word, trans: await lookupGlobalTrans(input.word), usphone: '', ukphone: '' },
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
    return rows.map(normalizeWordListItem).sort((left, right) => (left.order ?? left.id ?? 0) - (right.order ?? right.id ?? 0))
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
    tokens: [input.word],
    order: await nextOrder(input.listId),
    content: input.content,
    kind: 'text',
    data: { name: input.word, trans: await lookupGlobalTrans(input.word), usphone: '', ukphone: '' },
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
    entries.map((entry, index) => ({
      listId,
      word: entry.name,
      tokens: [entry.name],
      order: index,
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
  const resolvedTrans = trans.length > 0 ? trans : await lookupGlobalTrans(name)
  await db.wordListItems.add({
    listId,
    word: name,
    tokens: [name],
    order: await nextOrder(listId),
    content: `**${name}**`,
    kind: 'word',
    data: { name, trans: resolvedTrans, usphone: '', ukphone: '' },
    dict: '',
    createTime: now,
  })
  await db.wordLists.update(listId, { updateTime: now })
  return true
}

/** 给列表中没有释义的普通条目补全局词典；Markdown 单元不处理。 */
export async function backfillWordListTranslations(listId: number): Promise<IWordListItem[]> {
  const items = await db.wordListItems.where('listId').equals(listId).toArray()
  for (const item of items) {
    if (item.kind === 'markdown' || item.markdown) continue
    const current = normalizeWordTrans(item.data?.trans)
    if (current.length > 0) {
      if (!Array.isArray(item.data?.trans) && item.data) {
        item.data = { ...item.data, trans: current }
        if (item.id !== undefined) await db.wordListItems.update(item.id, { data: item.data })
      }
      continue
    }
    const trans = await lookupGlobalTrans(item.word)
    if (trans.length === 0) continue
    const data = {
      ...(item.data ?? { name: item.word, trans: [], usphone: '', ukphone: '' }),
      name: item.word,
      trans,
    }
    item.data = data
    if (item.id !== undefined) await db.wordListItems.update(item.id, { data })
  }
  return items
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

/** 按条目 id 删除；MD 条目与词单条目通用 */
export async function removeWordListItem(itemId: number): Promise<void> {
  const item = await db.wordListItems.get(itemId)
  if (!item) return
  await db.wordListItems.delete(itemId)
  await db.wordLists.update(item.listId, { updateTime: getUTCUnixTimestamp() })
}

/** 新建 Markdown 列表：wordLists.kind='markdown'，每个 unit 一条 wordListItems */
export async function createMarkdownList(name: string, units: ParsedMarkdownUnit[]): Promise<number> {
  const practiceUnits = units.filter((unit) => unit.words.length > 0)
  if (practiceUnits.length === 0) throw new Error('没有解析到可练习的加粗单词')

  const now = getUTCUnixTimestamp()
  return db.transaction('rw', db.wordLists, db.wordListItems, async () => {
    const listId = await db.wordLists.add({
      name: normalizeName(name).slice(0, 60),
      createTime: now,
      updateTime: now,
      kind: 'markdown',
      practiceCount: 0,
    })

    await db.wordListItems.bulkAdd(
      practiceUnits.map((unit, index) => {
        const parsed = parseUnitTranslation(unit.source)
        return {
          listId,
          word: unit.words.join(' · '),
          tokens: [...unit.words],
          order: index,
          content: unit.source,
          kind: 'markdown' as const,
          markdown: {
            translation: parsed.translation,
            translations: parsed.translations,
            redirects: parsed.redirects,
            readMode: unit.readMode,
          },
          dict: '',
          createTime: now,
          level: 0,
          streak: 0,
          correctCount: 0,
          rusty: false,
        }
      }),
    )

    return listId
  })
}

/** Markdown 列表总览：从 wordLists/wordListItems 派生 unit/word 计数 */
export function useMarkdownLists(): IMarkdownList[] {
  const lists = useLiveQuery(async () => {
    const rows = await db.wordLists.toArray()
    const items = await db.wordListItems.toArray()
    const counts = new Map<number, { units: number; words: number }>()
    const markdownListIds = new Set<number>()

    for (const item of items) {
      if (item.kind !== 'markdown') continue
      markdownListIds.add(item.listId)
      const count = counts.get(item.listId) ?? { units: 0, words: 0 }
      count.units += 1
      count.words += item.tokens?.length ?? 1
      counts.set(item.listId, count)
    }

    const mdLists = rows
      .filter((list) => list.kind === 'markdown' || (list.id !== undefined && markdownListIds.has(list.id)))
      .sort((left, right) => left.createTime - right.createTime)

    return mdLists.map((list) => ({
      id: list.id,
      name: list.name,
      createTime: list.createTime,
      updateTime: list.updateTime,
      sourceId: list.sourceId,
      unitCount: list.id === undefined ? 0 : counts.get(list.id)?.units ?? 0,
      wordCount: list.id === undefined ? 0 : counts.get(list.id)?.words ?? 0,
    })) satisfies IMarkdownList[]
  }, [])

  return lists ?? []
}

/** Markdown 练习读取：wordListItems(kind='markdown') → IMarkdownUnit */
export function useMarkdownUnits(listId: number | undefined, mode: PracticeStatsMode = 'typing'): IMarkdownUnit[] {
  const units = useLiveQuery(async () => {
    if (listId === undefined) return []
    const items = await db.wordListItems.where('listId').equals(listId).toArray()
    return items
      .filter((item) => item.kind === 'markdown')
      .sort((left, right) => (left.order ?? left.id ?? 0) - (right.order ?? right.id ?? 0))
      .map((item) => ({
        id: item.id,
        listId: item.listId,
        index: item.order ?? 0,
        source: item.content,
        words: item.tokens ?? [],
        readMode: item.markdown?.readMode,
        meta: item.markdown?.meta,
        level: mode === 'dictation' ? item.dictationLevel : item.level,
        streak: mode === 'dictation' ? item.dictationStreak : item.streak,
        correctCount: mode === 'dictation' ? item.dictationCorrectCount : item.correctCount,
        rusty: mode === 'dictation' ? item.dictationRusty : item.rusty,
        mastered: mode === 'dictation' ? item.dictationMastered : item.mastered,
        autoLevelDisabled: mode === 'dictation' ? item.dictationAutoLevelDisabled : item.autoLevelDisabled,
      })) satisfies IMarkdownUnit[]
  }, [listId, mode])

  return units ?? []
}

/** 清空列表条目，保留列表本身与 practiceCount */
export async function clearWordList(listId: number): Promise<void> {
  await db.transaction('rw', db.wordLists, db.wordListItems, async () => {
    await db.wordListItems.where('listId').equals(listId).delete()
    await db.wordLists.update(listId, { updateTime: getUTCUnixTimestamp() })
  })
}

/** 复制条目到新列表；等级从 0 开始 */
export async function copyWordListItemToNewList(item: IWordListItem, name: string): Promise<number> {
  const listId = await createWordList(name)
  await db.wordListItems.add({
    listId,
    word: item.word,
    tokens: item.tokens ?? [item.word],
    order: 0,
    content: item.content,
    kind: item.kind,
    data: item.data,
    markdown: item.markdown,
    dict: item.dict,
    createTime: getUTCUnixTimestamp(),
    level: 0,
    streak: 0,
    correctCount: 0,
    rusty: false,
  })
  return listId
}

export type WordListOverwriteEntry = {
  word: string
  content: string
  kind?: WordListItemKind
  data?: Word
  markdown?: IMarkdownItemData
}

/**
 * 覆盖追加：大小写敏感按 word 精确匹配；
 * 命中只改 content/data/markdown，保留 level/streak/rusty；未命中追加。
 */
export async function overwriteWordListItems(
  targetListId: number,
  entries: WordListOverwriteEntry[],
): Promise<{ updated: number; added: number }> {
  let updated = 0
  let added = 0
  const now = getUTCUnixTimestamp()

  const hasMarkdownEntry = entries.some((entry) => entry.kind === 'markdown' || entry.markdown !== undefined)

  await db.transaction('rw', db.wordLists, db.wordListItems, async () => {
    let order = await nextOrder(targetListId)
    for (const entry of entries) {
      const existed = await db.wordListItems.where('[listId+word]').equals([targetListId, entry.word]).first()
      if (existed?.id !== undefined) {
        await db.wordListItems.update(existed.id, {
          content: entry.content,
          ...(entry.kind ? { kind: entry.kind } : {}),
          ...(entry.data ? { data: entry.data } : {}),
          ...(entry.markdown ? { markdown: entry.markdown } : {}),
        })
        updated += 1
      } else {
        await db.wordListItems.add({
          listId: targetListId,
          word: entry.word,
          tokens: entry.markdown ? entry.word.split('&') : [entry.word],
          order,
          content: entry.content,
          kind: entry.kind ?? 'text',
          data: entry.data,
          markdown: entry.markdown,
          dict: '',
          createTime: now,
          level: 0,
          streak: 0,
          correctCount: 0,
          rusty: false,
        })
        order += 1
        added += 1
      }
    }
    await db.wordLists.update(targetListId, {
      updateTime: now,
      ...(hasMarkdownEntry ? { kind: 'markdown' as const } : {}),
    })
  })

  return { updated, added }
}
