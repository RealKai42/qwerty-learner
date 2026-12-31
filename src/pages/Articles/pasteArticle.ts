import { createProgress, toArticleName } from './article'
import type { CleanLine } from './cleanText'
import { countWords } from './cleanText'
import { splitSections } from './study/split'
import type { ArticleLine } from '@/utils/db/articles'
import { createRoundId, readArticleTexts, readPastedArticle, savePastedArticle } from '@/utils/db/articles'
import type { IStudy } from '@/utils/db/study'

const toText = (lines: { text: string }[]) => lines.map(({ text }) => text).join('\n')

/** The code between the paragraphs is no English. */
export const countArticleWords = (lines: { text: string; code?: string }[]) => {
  const text = lines.filter(({ code }) => code === undefined)
  return countWords(text.length > 0 ? text : lines)
}

/** The same text, pasted before. */
export async function findSame(lines: CleanLine[], wordCount = countArticleWords(lines)): Promise<string | undefined> {
  const text = toText(lines)
  for (const { id, wordCount: otherCount } of await readArticleTexts()) {
    if (otherCount !== wordCount) continue
    const other = await readPastedArticle(id)
    if (other && toText(other.lines) === text) return id
  }
}

/** Saves the sentences as an article of the user. With `study`, its words are learned before it is read. */
export function createPastedArticle(name: string, lines: (CleanLine & Pick<ArticleLine, 'code'>)[], study?: IStudy): string {
  const id = createRoundId()
  const text = { id, name: name || toArticleName(lines), wordCount: countArticleWords(lines), createdAt: Date.now() }
  const withIds = lines.map((line, index) => ({ ...line, id: index }))
  // The article is there at once, also when the browser cannot save it. Then the page says so.
  const progress = createProgress({ id, text, lines: withIds, starts: splitSections(withIds, []) })
  savePastedArticle(text, withIds, { ...progress, ...(study && { study }) })
  return id
}
