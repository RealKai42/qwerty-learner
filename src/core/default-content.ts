export type DefaultListKind = 'markdown' | 'word'

export interface DefaultListEntry {
  key: string
  name: string
  kind: DefaultListKind
  file: string
  description?: string
}

export interface DefaultManifest {
  version: number
  lists: DefaultListEntry[]
}

/** 校验并规范化 manifest；坏数据直接报错，避免下载出半个词单 */
export function parseDefaultManifest(value: unknown): DefaultManifest {
  if (!value || typeof value !== 'object') throw new Error('默认列表 manifest 格式错误')
  const raw = value as { version?: unknown; lists?: unknown }
  if (!Array.isArray(raw.lists)) throw new Error('默认列表 manifest 缺少 lists')

  const keys = new Set<string>()
  const lists = raw.lists.map((item): DefaultListEntry => {
    if (!item || typeof item !== 'object') throw new Error('默认列表条目格式错误')
    const row = item as Record<string, unknown>
    const key = typeof row.key === 'string' ? row.key.trim() : ''
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    const file = typeof row.file === 'string' ? row.file.trim() : ''
    const kind = row.kind === 'word' ? 'word' : row.kind === 'markdown' ? 'markdown' : undefined
    if (!key || !name || !file || !kind) throw new Error('默认列表条目缺少 key/name/file/kind')
    if (keys.has(key)) throw new Error(`默认列表 key 重复：${key}`)
    keys.add(key)
    return {
      key,
      name,
      kind,
      file,
      description: typeof row.description === 'string' ? row.description : undefined,
    }
  })

  return { version: typeof raw.version === 'number' ? raw.version : 1, lists }
}
