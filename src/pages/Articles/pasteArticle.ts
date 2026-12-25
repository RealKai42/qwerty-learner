import { createProgress, toArticleName } from './article'
import type { ArticleNotice } from './articleState'
import type { CleanLine } from './cleanText'
import { cleanText, countWords } from './cleanText'
import { splitParts } from './parts'
import { createRoundId, readArticleTexts, readPastedArticle, savePastedArticle } from '@/utils/db/articles'

const toText = (lines: { text: string }[]) => lines.map(({ text }) => text).join('\n')

/** The same text, pasted before. */
async function findSame(lines: CleanLine[], wordCount: number): Promise<string | undefined> {
  const text = toText(lines)
  for (const { id, wordCount: otherCount } of await readArticleTexts()) {
    if (otherCount !== wordCount) continue
    const other = await readPastedArticle(id)
    if (other && toText(other.lines) === text) return id
  }
}

/** Saves the English of a text as an article. Returns nothing when it has none. */
export async function pasteArticle(input: string, from?: string): Promise<{ id: string; notice: ArticleNotice } | undefined> {
  const { lines, removed, isCode, isCut } = cleanText(input)
  if (lines.length === 0) return undefined
  const wordCount = countWords(lines)
  const sameId = await findSame(lines, wordCount)
  if (sameId) return { id: sameId, notice: { kind: 'pastedBefore' } }

  const id = createRoundId()
  const text = { id, name: toArticleName(lines), wordCount, createdAt: Date.now() }
  const withIds = lines.map((line, index) => ({ ...line, id: index }))
  // The article is there at once, also when the browser cannot save it. Then the page says so.
  savePastedArticle(text, withIds, createProgress({ id, text, lines: withIds, starts: splitParts(withIds) }))
  return { id, notice: { kind: 'pasted', wordCount, lineCount: lines.length, removed, isCode, isCut, from } }
}
