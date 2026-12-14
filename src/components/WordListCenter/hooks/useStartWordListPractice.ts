import { buildListPracticeWords } from '@/core/practice'
import { getItemStats } from '@/core/practice/item-stats'
import type { PracticeStatsMode } from '@/core/practice/level'
import { buildListChapters } from '@/core/practice/list-chapter'
import { idDictionaryMap } from '@/resources/dictionary'
import {
  chapterLengthAtom,
  currentChapterAtom,
  ignoreProficiencyAtom,
  wordDictationConfigAtom,
  dictationStatsSourceAtom,
  currentDictIdAtom,
  listChapterCountAtom,
  listPageMemoryAtom,
  listPracticeAtom,
  lastPracticeAtom,
  markdownPracticeAtom,
  mdPageMemoryAtom,
  reviewModeInfoAtom,
} from '@/store'
import { db } from '@/utils/db'
import { ReviewRecord } from '@/utils/db/record'
import { backfillWordListTranslations } from '@/utils/db/word-list'
import type { IWordListItem } from '@/utils/db/word-list'
import { resolvePageMemory } from '@/utils/page-memory'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * 用自建词单进入练习：复用「错题复习」的模式，把词单里的单词当作复习列表。
 * 词单可能跨词库，练习时按占比最高的词库决定语言与发音设置。
 * 按活跃等级与出现周期挑选本次要练的条目。
 */
export function useStartWordListPractice() {
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const setCurrentChapter = useSetAtom(currentChapterAtom)
  const setCurrentDictId = useSetAtom(currentDictIdAtom)
  const setListPractice = useSetAtom(listPracticeAtom)
  const setMarkdownPractice = useSetAtom(markdownPracticeAtom)
  const setLastPractice = useSetAtom(lastPracticeAtom)
  const setListChapterCount = useSetAtom(listChapterCountAtom)
  const chapterLength = useAtomValue(chapterLengthAtom)
  const ignoreProficiency = useAtomValue(ignoreProficiencyAtom)
  const listPageMemory = useAtomValue(listPageMemoryAtom)
  const mdPageMemory = useAtomValue(mdPageMemoryAtom)
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const dictationStatsSource = useAtomValue(dictationStatsSourceAtom)
  const useDictationStats = wordDictationConfig.isOpen && dictationStatsSource === 'dictation'
  const useTypingRusty = wordDictationConfig.isOpen && dictationStatsSource === 'typing-rusty'
  const statsMode: PracticeStatsMode = useDictationStats ? 'dictation' : 'typing'
  const writeMode: PracticeStatsMode = useDictationStats ? 'dictation' : 'typing'
  const navigate = useNavigate()

  return useCallback(
    async (items: IWordListItem[]) => {
      if (items.length === 0) return

      const listId = items[0].listId
      const refreshedItems = await backfillWordListTranslations(listId)
      const list = await db.wordLists.get(listId)
      const completedPractices = (writeMode === 'dictation' ? list?.dictationPracticeCount : list?.practiceCount) ?? 0
      const hasMarkdownItems = refreshedItems.some((item) => item.kind === 'markdown' || item.markdown !== undefined)

      if (list?.kind === 'markdown' || hasMarkdownItems) {
        if (list?.kind !== 'markdown') {
          await db.wordLists.update(listId, { kind: 'markdown', updateTime: Date.now() })
        }
        const legacyKey = list?.sourceId === undefined ? undefined : String(list.sourceId)
        setReviewModeInfo({ isReviewMode: false, reviewRecord: undefined })
        const startChapter = resolvePageMemory('mdPageMemory', mdPageMemory, String(listId), legacyKey)
        window.localStorage.setItem('currentChapter', JSON.stringify(startChapter))
        setCurrentChapter(startChapter)
        setMarkdownPractice({ listId, name: list?.name ?? '' })
        setListPractice({
          listId,
          name: list?.name ?? '',
          practiceCount: completedPractices,
          countPractice: !ignoreProficiency,
          countMode: writeMode,
        })
        setLastPractice({ type: 'md', listId, name: list?.name ?? '' })
        navigate('/')
        return
      }

      const sourceItems = useTypingRusty ? refreshedItems.filter((item) => getItemStats(item, 'typing').rusty) : refreshedItems
      const chapterItems = sourceItems.map((item) => ({ ...item, ...getItemStats(item, statsMode) }))
      const chapters = buildListChapters(chapterItems, chapterLength, completedPractices, ignoreProficiency)
      const chapterIndex = Math.min(Math.max(listPageMemory[String(listId)] ?? 0, 0), Math.max(0, chapters.length - 1))
      const chapter = chapters[chapterIndex]
      const practiceItems = chapter?.items ?? []
      if (practiceItems.length === 0) return

      const dictWeights = new Map<string, number>()
      for (const item of practiceItems) {
        dictWeights.set(item.dict, (dictWeights.get(item.dict) ?? 0) + 1)
      }

      let dictId = practiceItems[0].dict
      let maxWeight = 0
      dictWeights.forEach((weight, id) => {
        if (weight > maxWeight) {
          maxWeight = weight
          dictId = id
        }
      })
      if (!idDictionaryMap[dictId]) dictId = 'cet4'

      setListPractice({
        listId,
        name: list?.name ?? '',
        practiceCount: completedPractices,
        countPractice: !ignoreProficiency,
        countMode: writeMode,
      })
      setLastPractice({ type: 'list', listId, name: list?.name ?? '' })
      setCurrentDictId(dictId)
      setCurrentChapter(chapterIndex)
      setListChapterCount(chapters.length)
      setReviewModeInfo({
        isReviewMode: true,
        reviewRecord: new ReviewRecord(dictId, buildListPracticeWords(chapterItems, statsMode)),
      })
      navigate('/')
    },
    [
      chapterLength,
      ignoreProficiency,
      listPageMemory,
      mdPageMemory,
      navigate,
      setCurrentChapter,
      setCurrentDictId,
      setListChapterCount,
      setListPractice,
      setMarkdownPractice,
      setReviewModeInfo,
      statsMode,
      writeMode,
      useTypingRusty,
    ],
  )
}
