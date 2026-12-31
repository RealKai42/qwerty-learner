import { getChapterName } from '.'
import { fetchJson } from './wordListFetcher'
import i18n from '@/i18n'
import { getDictionaryName } from '@/i18n/dictionary'
import type { LibraryArticle } from '@/resources/articles'
import { idDictionaryMap } from '@/resources/dictionary'
import { useMemo } from 'react'
import useSWR, { preload } from 'swr'

/** A short text with words of a chapter, as the results of the chapter offer it. */
export type ChapterText = {
  id: string
  title: string
  titleZh: string
  /** The words of the chapter that it has, in small letters. */
  words: string[]
  /** Only for one that was written for several chapters: how many words of theirs it has. */
  total?: number
}
type ChapterTextFile = { text: { en: string; zh: string }[][] } & Pick<NonNullable<LibraryArticle['chapterText']>, 'language' | 'forms'>
/** The chapters of a dictionary that have a text, by their index. */
type ChapterTexts = { [chapter: string]: ChapterText | undefined }

const getUrl = (kind: 'dict' | 'text', id: string) => `/chapter-texts/${encodeURIComponent(`${kind}-${id}`)}.json?${CHAPTER_TEXTS.version}`

/**
 * Its records and its place are kept under this id, as those of an article. The chapter is a part of it, because the same
 * text has other words to practice in another chapter. The text is too, because a record tells a sentence by its number.
 */
const toArticleId = (dict: string, chapter: number, text: string) => `chapter:${dict}:${chapter}:${text}`

function parseArticleId(id: string) {
  const [, dict, chapter, text] = id.match(/^chapter:(.+):(\d+):([a-z0-9-]+)$/) ?? []
  return dict ? { dict, chapter: Number(chapter), text } : undefined
}

export const isChapterTextId = (id: string | null | undefined) => !!id && parseArticleId(id) !== undefined

/** What the statistics call it. They have no need for its title, which would be another download. */
export function getChapterTextName(id: string): string | undefined {
  const parsed = parseArticleId(id)
  const dictionary = parsed && idDictionaryMap[parsed.dict]
  if (!dictionary) return undefined
  return i18n.t('chapterText.nameInStats', { dict: getDictionaryName(dictionary), chapter: getChapterName(dictionary, parsed.chapter) })
}

const fetchTexts = (url: string) => fetchJson<ChapterTexts>(url)

/** Gets the list early, so that the results do not move when it arrives. */
export function preloadChapterTexts(dict: string) {
  if (CHAPTER_TEXTS.dicts.includes(dict)) preload(getUrl('dict', dict), fetchTexts).catch(() => undefined)
}

/** The text for a chapter, once the list of the dictionary is here. Without a connection there is none. */
export function useChapterText(dict: string, chapter: number): (ChapterText & { articleId: string }) | undefined {
  const { data } = useSWR(CHAPTER_TEXTS.dicts.includes(dict) ? getUrl('dict', dict) : null, fetchTexts, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
  })
  const text = data?.[chapter]
  return text && { ...text, articleId: toArticleId(dict, chapter, text.id) }
}

export type ListedChapterText = ChapterText & { articleId: string; chapter: number }

/** Every text of a dictionary, in the order of its chapters. Empty without one, and `undefined` until the list is here. */
export function useChapterTexts(dict: string): ListedChapterText[] | undefined {
  const hasTexts = CHAPTER_TEXTS.dicts.includes(dict)
  const { data, error } = useSWR(hasTexts ? getUrl('dict', dict) : null, fetchTexts, {
    revalidateOnFocus: false,
    revalidateIfStale: false,
  })
  return useMemo(() => {
    if (!hasTexts || error) return []
    return (
      data &&
      Object.entries(data).flatMap(([key, text]) => {
        const chapter = Number(key)
        return text ? [{ ...text, chapter, articleId: toArticleId(dict, chapter, text.id) }] : []
      })
    )
  }, [data, dict, error, hasTexts])
}

/** The text as an article, or nothing when the id is none of a chapter. */
export async function fetchChapterText(id: string) {
  const parsed = parseArticleId(id)
  if (!parsed) return undefined
  const [{ title, titleZh, text, language, forms }, chapters] = await Promise.all([
    fetchJson<Pick<LibraryArticle, 'title' | 'titleZh'> & ChapterTextFile>(getUrl('text', parsed.text)),
    CHAPTER_TEXTS.dicts.includes(parsed.dict) ? fetchTexts(getUrl('dict', parsed.dict)) : undefined,
  ])
  const current = chapters?.[parsed.chapter]
  const library: LibraryArticle = {
    id,
    title,
    titleZh,
    about: '',
    author: '',
    kind: 'story',
    level: 2,
    source: '',
    lineCount: text.flat().length,
    wordCount: 0,
    chapterText: {
      dict: parsed.dict,
      chapter: parsed.chapter,
      words: current?.id === parsed.text ? current.words : [],
      language,
      forms,
    },
  }
  return { library, paragraphs: text }
}
