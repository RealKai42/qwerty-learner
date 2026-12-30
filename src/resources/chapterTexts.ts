import type { LibraryArticle } from './articles'
import data from './chapterTexts.json'

/** A short text that uses the words of a chapter. */
export type ChapterText = LibraryArticle & { chapterText: { dict: string; chapter: number; targets: string[] } }

const chapterTexts: ChapterText[] = data.map(({ dict, chapter, targets, ...text }) => ({
  ...text,
  about: '',
  kind: 'story',
  level: 2,
  author: '',
  source: '',
  chapterText: { dict, chapter, targets },
}))

export const findChapterText = (dict: string, chapter: number) =>
  chapterTexts.find(({ chapterText }) => chapterText.dict === dict && chapterText.chapter === chapter)

export const findChapterTextById = (id: string) => chapterTexts.find((text) => text.id === id)
