export type PromptItem = {
  id: string
  title: string
  description: string
  tags: string[]
  /** 完整提示词，里面的【...】是给用户的占位符 */
  prompt: string
  order?: number
}

type ParsedFrontmatter = {
  meta: Record<string, string>
  body: string
}

function parseFrontmatter(raw: string): ParsedFrontmatter | null {
  const text = raw.replace(/\r\n?/g, '\n')
  if (!text.startsWith('---\n')) return null

  const end = text.indexOf('\n---\n', 4)
  if (end < 0) return null

  const header = text.slice(4, end)
  const body = text.slice(end + 5)
  const meta: Record<string, string> = {}

  for (const line of header.split('\n')) {
    const index = line.indexOf(':')
    if (index <= 0) continue
    meta[line.slice(0, index).trim()] = line.slice(index + 1).trim()
  }

  return { meta, body }
}

/** 解析单个提示词 txt（frontmatter + 正文）；测试也用它 */
export function parsePromptFile(id: string, raw: string): PromptItem | null {
  const parsed = parseFrontmatter(raw)
  if (!parsed) return null

  const title = parsed.meta.title?.trim()
  const description = parsed.meta.description?.trim()
  const prompt = parsed.body.trim()
  if (!title || !description || !prompt) return null

  const tags = (parsed.meta.tags ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
  const order = Number(parsed.meta.order)

  return {
    id,
    title,
    description,
    tags,
    prompt,
    ...(Number.isFinite(order) ? { order } : {}),
  }
}
