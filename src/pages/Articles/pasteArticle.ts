import { createProgress, toArticleName } from './article'
import type { CleanLine } from './cleanText'
import { countWords } from './cleanText'
import { splitParts } from './parts'
import { createRoundId, readArticleTexts, readPastedArticle, savePastedArticle } from '@/utils/db/articles'

const toText = (lines: { text: string }[]) => lines.map(({ text }) => text).join('\n')

/** The same text, pasted before. */
export async function findSame(lines: CleanLine[], wordCount: number): Promise<string | undefined> {
  const text = toText(lines)
  for (const { id, wordCount: otherCount } of await readArticleTexts()) {
    if (otherCount !== wordCount) continue
    const other = await readPastedArticle(id)
    if (other && toText(other.lines) === text) return id
  }
}

/** Saves the sentences as an article of the user. */
export function createPastedArticle(name: string, lines: CleanLine[]): string {
  const id = createRoundId()
  const text = { id, name: name || toArticleName(lines), wordCount: countWords(lines), createdAt: Date.now() }
  const withIds = lines.map((line, index) => ({ ...line, id: index }))
  // The article is there at once, also when the browser cannot save it. Then the page says so.
  savePastedArticle(text, withIds, createProgress({ id, text, lines: withIds, starts: splitParts(withIds) }))
  return id
}
