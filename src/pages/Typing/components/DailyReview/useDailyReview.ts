import { useNextPageState } from '@/hooks/useBackToPractice'
import { useIsOpenRef } from '@/hooks/useIsOpenRef'
import { useListPractice } from '@/hooks/useListPractice'
import { currentDictInfoAtom } from '@/store'
import { customDictsVersionAtom } from '@/store/customDictsAtom'
import { currentPlaceAtom } from '@/store/dictPlaceAtom'
import { memorizeConfigAtom } from '@/store/memorizeAtom'
import { showNotice } from '@/store/noticeAtom'
import { DAILY_REVIEW_ID } from '@/store/wordBookAtom'
import type { LanguageType } from '@/typings'
import type { PlanSettings, TodayCount } from '@/utils/memorize'
import { countToday } from '@/utils/memorize'
import { countTodaysReview, startTodaysReview } from '@/utils/review'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

/** What the cards need to know to choose the words of today. `isOnPage` is false for the review that the practice offers. */
export function usePlanSettings(isOnPage = false): PlanSettings {
  const { newPerDay, source, hasStarted } = useAtomValue(memorizeConfigAtom)
  const place = useAtomValue(currentPlaceAtom)
  const dictId = place?.dictId
  const chapter = place?.chapter ?? 0
  const hasFresh = isOnPage || hasStarted
  return useMemo(
    () => ({ newPerDay, source, hasFresh, place: dictId === undefined ? undefined : { dictId, chapter } }),
    [newPerDay, source, hasFresh, dictId, chapter],
  )
}

/** The address of the cards that begins with the first one, without the page before it. */
export const START_CARDS_PATH = '/memorize?review'

/** English words are reviewed on cards. */
const countReviews = async (language: LanguageType, settings: PlanSettings): Promise<TodayCount> =>
  language === 'en' ? countToday(settings) : { total: await countTodaysReview(language), freshCount: 0 }

/** How many words are left to review today, and how many new ones are among them. Pass something that changes when there may be new records. */
export function useReviewCount(revision: unknown) {
  const { language } = useAtomValue(currentDictInfoAtom)
  // The user may have taken a word out of a dictionary of their own.
  const dictsVersion = useAtomValue(customDictsVersionAtom)
  const [count, setCount] = useState<TodayCount>({ total: 0, freshCount: 0 })
  const settings = usePlanSettings()

  useEffect(() => {
    let isStale = false
    const update = () => {
      // The page can stay open until the next day.
      if (document.visibilityState === 'hidden') return
      countReviews(language, settings)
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
  }, [language, revision, dictsVersion, settings])

  return count
}

/** How many words are left to review today, read once, as soon as `isReady`. */
export function useLeftReviewCount(isReady: boolean): number | undefined {
  const { language } = useAtomValue(currentDictInfoAtom)
  const [count, setCount] = useState<number>()
  const settings = usePlanSettings()

  useEffect(() => {
    if (!isReady) return
    let isStale = false
    countReviews(language, settings)
      .then(({ total }) => {
        if (!isStale) setCount(total)
      })
      .catch((error) => console.error('读取今日复习时出错：', error))
    return () => {
      isStale = true
    }
  }, [isReady, language, settings])

  return count
}

/**
 * Opens the review of today: the cards for English, and for other languages a list in place of the current chapter.
 * `language` is for another one than that of the current dictionary.
 */
export function useStartReview() {
  const { t } = useTranslation()
  const { language } = useAtomValue(currentDictInfoAtom)
  const { start } = useListPractice()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const isLoadingRef = useRef(false)
  const isOpenRef = useIsOpenRef()

  /** Returns whether there was a word to review. */
  return useCallback(
    async (options?: { isMore?: boolean; language?: LanguageType }): Promise<boolean> => {
      const chosen = options?.language ?? language
      if (chosen === 'en') {
        navigate(START_CARDS_PATH, { state: nextPageState })
        return true
      }
      if (isLoadingRef.current) return true
      isLoadingRef.current = true
      try {
        const words = await startTodaysReview(chosen, options)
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
    [isOpenRef, language, navigate, nextPageState, start, t],
  )
}
