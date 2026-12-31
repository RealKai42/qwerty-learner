import type { ArticleItem, ArticleListData } from './useArticleList'
import { usePageMemory } from '@/hooks/usePageMemory'
import { getDictionaryName } from '@/i18n/dictionary'
import { idDictionaryMap } from '@/resources/dictionary'
import { currentDictInfoAtom } from '@/store'
import { currentPlaceAtom } from '@/store/dictPlaceAtom'
import { getChapterName } from '@/utils'
import { useChapterTexts } from '@/utils/chapterTexts'
import { db } from '@/utils/db'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

/** How many texts are on show before a click on "all". */
const MAX_TEXTS = 3

/** The chapters of a dictionary that the user has finished, by the time of the last one. */
async function readFinishedChapters(dict: string): Promise<Map<number, number>> {
  const chapters = new Map<number, number>()
  await db.chapterRecords
    .where('dict')
    .equals(dict)
    .each(({ chapter, timeStamp }) => {
      if (chapter !== null) chapters.set(chapter, Math.max(chapters.get(chapter) ?? 0, timeStamp))
    })
  return chapters
}

/**
 * The texts that go with the chapters of the current dictionary: those of the finished chapters first, the latest on top,
 * and then the others in their order. `undefined` until they are read, so that the rows below do not jump.
 */
export function useChapterTextItems({ progress }: ArticleListData) {
  const { t, i18n } = useTranslation()
  const place = useAtomValue(currentPlaceAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const dictionary = (place && idDictionaryMap[place.dictId]) ?? currentDictInfo
  const texts = useChapterTexts(dictionary.id)
  // Without the database, the texts are in the order of the chapters.
  const finished = useLiveQuery(() => readFinishedChapters(dictionary.id).catch(() => new Map<number, number>()), [dictionary.id])
  const [openDict, setOpenDict] = usePageMemory<string | undefined>('articles/chapterTexts', undefined)
  const isAllShown = openDict === dictionary.id
  const isEnglish = ['en', 'code'].includes(dictionary.language)

  if (!texts || !finished) return undefined
  const getTime = (chapter: number) => finished.get(chapter) ?? 0
  const items: ArticleItem[] = [...texts]
    .sort((a, b) => getTime(b.chapter) - getTime(a.chapter) || a.chapter - b.chapter)
    .map(({ articleId, chapter, title, titleZh }) => ({
      id: articleId,
      name: i18n.language === 'en' ? title : titleZh,
      detail: `${getChapterName(dictionary, chapter)}${i18n.language === 'en' ? '' : `${t('common.comma')}${title}`}`,
      isChapterText: true,
      progress: progress.get(articleId),
    }))
  return {
    /** Whether the articles of the library are in the language that the user learns. */
    isEnglish,
    title: t('article.chapterTexts', { name: getDictionaryName(dictionary) }),
    total: items.length,
    shown: isAllShown ? items : items.slice(0, MAX_TEXTS),
    showAll: () => setOpenDict(dictionary.id),
  }
}
