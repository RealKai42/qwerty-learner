import type { PromptItem } from './prompts'
import { parsePromptFile } from './prompts'

/**
 * 动态加载提示词：public/prompts/index.json + 各 txt。
 * 新增/删除提示词只需要改 public/prompts，不需要改代码或重新构建。
 */
export async function fetchPrompts(): Promise<PromptItem[]> {
  const base = import.meta.env.BASE_URL
  const indexResponse = await fetch(`${base}prompts/index.json`)
  if (!indexResponse.ok) {
    throw new Error(`加载提示词清单失败（${indexResponse.status}）`)
  }

  const index = (await indexResponse.json()) as string[] | { prompts?: string[] }
  const files = Array.isArray(index) ? index : index.prompts ?? []

  const items = await Promise.all(
    files.map(async (file) => {
      const response = await fetch(`${base}prompts/${file}`)
      if (!response.ok) return null
      return parsePromptFile(file.replace(/\.txt$/i, ''), await response.text())
    }),
  )

  return items
    .filter((item): item is PromptItem => item !== null)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id))
}
