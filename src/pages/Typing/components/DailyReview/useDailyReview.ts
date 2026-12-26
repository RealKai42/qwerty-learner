import { useListPractice } from '@/hooks/useListPractice'
import { currentDictInfoAtom } from '@/store'
import { customDictsVersionAtom } from '@/store/customDictsAtom'
import { showNotice } from '@/store/noticeAtom'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import { countTodaysReview, startTodaysReview } from '@/utils/review'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** How many words are left to review today. Pass something that changes when there may be new records. */
export function useReviewCount(revision: unknown) {
  const { language } = useAtomValue(currentDictInfoAtom)
  // The user may have taken a word out of a dictionary of their own.
  const dictsVersion = useAtomValue(customDictsVersionAtom)
  const [count, setCount] = useState(0)

  useEffect(() => {
    let isStale = false
    const update = () => {
      // The page can stay open until the next day.
      if (document.visibilityState === 'hidden') return
      countTodaysReview(language)
        .then((newCount) => {
          if (!isStale) setCount(newCount)
        })
        .catch((error) => console.error('读取今日复习时出错：', error))
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      isStale = true
      document.removeEventListener('visibilitychange', update)
    }
  }, [language, revision, dictsVersion])

  return count
}

/** Opens the review of today in place of the current chapter. */
export function useStartReview() {
  const { t } = useTranslation()
  const { language } = useAtomValue(currentDictInfoAtom)
  const { start } = useListPractice()
  const isLoadingRef = useRef(false)
  // The dictionaries can take a while. The review must not open after the user has left.
  const isOpenRef = useRef(true)
  useEffect(() => {
    isOpenRef.current = true
    return () => {
      isOpenRef.current = false
    }
  }, [])

  /** Returns whether there was a word to review. */
  return useCallback(
    async (options?: { isMore: boolean }): Promise<boolean> => {
      if (isLoadingRef.current) return true
      isLoadingRef.current = true
      try {
        const words = await startTodaysReview(language, options)
        if (words.length > 0 && isOpenRef.current) start(DAILY_REVIEW_ID, words)
        return words.length > 0
      } catch (error) {
        console.error('Failed to start the review:', error)
        if (isOpenRef.current) showNotice(t('errorBook.practiceFailed'))
        return true
      } finally {
        isLoadingRef.current = false
      }
    },
    [language, start, t],
  )
}
