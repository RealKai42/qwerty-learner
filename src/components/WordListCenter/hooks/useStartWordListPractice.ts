import { buildListPracticeWords, shouldIncludeWord } from '@/core/practice'
import { idDictionaryMap } from '@/resources/dictionary'
import { currentChapterAtom, currentDictIdAtom, listPracticeAtom, reviewModeInfoAtom } from '@/store'
import { db } from '@/utils/db'
import { ReviewRecord } from '@/utils/db/record'
import type { IWordListItem } from '@/utils/db/word-list'
import { useSetAtom } from 'jotai'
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
  const navigate = useNavigate()

  return useCallback(
    async (items: IWordListItem[]) => {
      if (items.length === 0) return

      const listId = items[0].listId
      const list = await db.wordLists.get(listId)
      const completedPractices = list?.practiceCount ?? 0

      let practiceItems = items.filter((item) => shouldIncludeWord(item, completedPractices))
      if (practiceItems.length === 0) {
        // 全部都没到期时，至少练最低等级的那一批
        const minLevel = Math.min(...items.map((item) => item.level ?? 0))
        practiceItems = items.filter((item) => (item.level ?? 0) === minLevel)
      }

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

      setListPractice({ listId, practiceCount: completedPractices })
      setCurrentDictId(dictId)
      setCurrentChapter(-1)
      setReviewModeInfo({
        isReviewMode: true,
        reviewRecord: new ReviewRecord(dictId, buildListPracticeWords(practiceItems)),
      })
      navigate('/')
    },
    [navigate, setCurrentChapter, setCurrentDictId, setListPractice, setReviewModeInfo],
  )
}
