import { parseDefaultManifest } from '@/core/default-content'
import type { DefaultListEntry, DefaultManifest } from '@/core/default-content'
import { db } from '@/utils/db'
import { createMarkdownList, importCsvWordList } from '@/utils/db/word-list'
import { parseMarkdownUnits } from '@/utils/markdown/parser'

export type { DefaultListEntry, DefaultListKind, DefaultManifest } from '@/core/default-content'

export interface DefaultWordEntry {
  word: string
  trans?: string[]
  content?: string
}

export interface DownloadDefaultResult {
  created: number
  skipped: number
  failed: number
}

const assetUrl = (path: string) => `${import.meta.env.BASE_URL}defaults/${path.replace(/^\/+/, '')}`

export async function fetchDefaultManifest(): Promise<DefaultManifest> {
  const response = await fetch(assetUrl('index.json'))
  if (!response.ok) throw new Error(`默认列表清单加载失败（${response.status}）`)
  return parseDefaultManifest(await response.json())
}

async function downloadMarkdownList(entry: DefaultListEntry): Promise<void> {
  const response = await fetch(assetUrl(entry.file))
  if (!response.ok) throw new Error(`下载失败（${response.status}）`)
  const source = await response.text()
  const units = parseMarkdownUnits(source)
  if (units.filter((unit) => unit.words.length > 0).length === 0) throw new Error('没有解析到可练习的单元')
  const listId = await createMarkdownList(entry.name, units)
  await db.wordLists.update(listId, { builtinKey: entry.key })
}

async function downloadWordList(entry: DefaultListEntry): Promise<void> {
  const response = await fetch(assetUrl(entry.file))
  if (!response.ok) throw new Error(`下载失败（${response.status}）`)
  const payload = await response.json()
  if (!Array.isArray(payload)) throw new Error('词单文件必须是数组')

  const entries = payload
    .map((item): { name: string; trans: string[]; usphone: string; ukphone: string } | null => {
      if (typeof item === 'string') return { name: item.trim(), trans: [], usphone: '', ukphone: '' }
      if (!item || typeof item !== 'object') return null
      const row = item as DefaultWordEntry
      const name = typeof row.word === 'string' ? row.word.trim() : ''
      if (!name) return null
      return {
        name,
        trans: Array.isArray(row.trans) ? row.trans.filter((value): value is string => typeof value === 'string') : [],
        usphone: '',
        ukphone: '',
      }
    })
    .filter((item): item is { name: string; trans: string[]; usphone: string; ukphone: string } => item !== null)

  if (entries.length === 0) throw new Error('词单文件没有有效单词')
  const listId = await importCsvWordList(entry.name, entries)
  await db.wordLists.update(listId, { builtinKey: entry.key })
}

/**
 * 用户主动点击「获取默认列表」时调用。
 * 不自动播种；已有同 builtinKey 的列表跳过，不覆盖用户修改。
 */
export async function downloadDefaultLists(keys?: string[]): Promise<DownloadDefaultResult> {
  const manifest = await fetchDefaultManifest()
  const wanted = keys && keys.length > 0 ? new Set(keys) : undefined
  const existingLists = await db.wordLists.toArray()
  const existingKeys = new Set(existingLists.map((list) => list.builtinKey).filter((key): key is string => Boolean(key)))

  const result: DownloadDefaultResult = { created: 0, skipped: 0, failed: 0 }
  for (const entry of manifest.lists) {
    if (wanted && !wanted.has(entry.key)) continue
    if (existingKeys.has(entry.key)) {
      result.skipped += 1
      continue
    }

    try {
      if (entry.kind === 'markdown') await downloadMarkdownList(entry)
      else await downloadWordList(entry)
      existingKeys.add(entry.key)
      result.created += 1
    } catch (error) {
      console.error(`默认列表 ${entry.key} 下载失败`, error)
      result.failed += 1
    }
  }

  return result
}
