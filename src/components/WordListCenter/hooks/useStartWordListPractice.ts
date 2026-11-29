import { buildListPracticeWords } from '@/core/practice'
import { idDictionaryMap } from '@/resources/dictionary'
import { currentChapterAtom, currentDictIdAtom, reviewModeInfoAtom } from '@/store'
import { ReviewRecord } from '@/utils/db/record'
import type { IWordListItem } from '@/utils/db/word-list'
import { useSetAtom } from 'jotai'
import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/**
 * 用自建词单进入练习：复用「错题复习」的模式，把词单里的单词当作复习列表。
 * 词单可能跨词库，练习时按占比最高的词库决定语言与发音设置。
 */
export function useStartWordListPractice() {
  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const setCurrentChapter = useSetAtom(currentChapterAtom)
  const setCurrentDictId = useSetAtom(currentDictIdAtom)
  const navigate = useNavigate()

  return useCallback(
    (items: IWordListItem[]) => {
      if (items.length === 0) return

      const dictWeights = new Map<string, number>()
      for (const item of items) {
        dictWeights.set(item.dict, (dictWeights.get(item.dict) ?? 0) + 1)
      }

      let dictId = items[0].dict
      let maxWeight = 0
      dictWeights.forEach((weight, id) => {
        if (weight > maxWeight) {
          maxWeight = weight
          dictId = id
        }
      })
      if (!idDictionaryMap[dictId]) dictId = 'cet4'

      setCurrentDictId(dictId)
      setCurrentChapter(-1)
      setReviewModeInfo({
        isReviewMode: true,
        reviewRecord: new ReviewRecord(dictId, buildListPracticeWords(items)),
      })
      navigate('/')
    },
    [navigate, setCurrentChapter, setCurrentDictId, setReviewModeInfo],
  )
}
