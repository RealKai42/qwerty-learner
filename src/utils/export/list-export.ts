import { toPlainText } from '../../core/practice'
import type { IWordListItem } from '../db/word-list'

export type ListExportFormat = 'markdown' | 'text' | 'json'

export type ListExportFile = {
  filename: string
  mime: string
  content: string
}

const EXTENSION: Record<ListExportFormat, string> = {
  markdown: 'md',
  text: 'txt',
  json: 'json',
}

const MIME: Record<ListExportFormat, string> = {
  markdown: 'text/markdown;charset=utf-8',
  text: 'text/plain;charset=utf-8',
  json: 'application/json;charset=utf-8',
}

function safeName(name: string): string {
  return (name || 'list').replace(/[\\/:*?"<>|]/g, '_').slice(0, 40)
}

/**
 * 把词单导出为文件内容（纯函数，便于测试）。
 * - markdown：可直接导入「Markdown 单元练习」，单元之间用 --- 分隔；
 * - text：每行一个单词 / 一句原文，适合喂给 AI；
 * - json：完整条目备份。
 */
export function buildListExport(
  format: ListExportFormat,
  listName: string,
  items: IWordListItem[],
  now: Date = new Date(),
): ListExportFile {
  const stamp = now.toISOString().slice(0, 10)
  const filename = `${safeName(listName)}-${stamp}.${EXTENSION[format]}`

  if (format === 'json') {
    return {
      filename,
      mime: MIME.json,
      content: JSON.stringify({ name: listName, exportedAt: now.toISOString(), items }, null, 2),
    }
  }

  if (format === 'text') {
    const lines = items.map((item) => (item.kind === 'text' ? toPlainText(item.content) : item.word))
    return { filename, mime: MIME.text, content: lines.join('\n') + '\n' }
  }

  const units = items.map((item) => {
    if (item.kind === 'text') return item.content
    const trans = item.data?.trans?.[0]
    return trans ? `**${item.word}** — ${trans}` : `**${item.word}**`
  })

  return {
    filename,
    mime: MIME.markdown,
    content: units.join('\n\n---\n\n') + '\n',
  }
}
