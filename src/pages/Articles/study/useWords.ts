import type { Analysis } from './analyse'
import { analyse, isTechText } from './analyse'
import { loadMeanings, loadWordIndex } from './loadWords'
import type { WordIndex } from './wordIndex'
import type { ArticleLine } from '@/utils/db/articles'
import { useEffect, useMemo, useState } from 'react'

/** What is known of the words of an article. */
export type ArticleWords = { index: WordIndex; analysis: Analysis; isTech: boolean }

/** The list of all words, which is needed once. */
export function useWordIndex() {
  const [index, setIndex] = useState<WordIndex>()
  const [hasFailed, setHasFailed] = useState(false)
  const [tryCount, setTryCount] = useState(0)
  useEffect(() => {
    let isCurrent = true
    setHasFailed(false)
    loadWordIndex().then(
      (index) => isCurrent && setIndex(index),
      (error) => {
        console.error('加载词表时出错：', error)
        if (isCurrent) setHasFailed(true)
      },
    )
    return () => {
      isCurrent = false
    }
  }, [tryCount])
  return { index, hasFailed, retry: () => setTryCount((count) => count + 1) }
}

export function useArticleWords(index: WordIndex | undefined, lines: ArticleLine[]): ArticleWords | undefined {
  return useMemo(() => index && { index, analysis: analyse(index, lines), isTech: isTechText(lines) }, [index, lines])
}

/** Loads the meanings of these words. The number changes when there are more of them. */
export function useMeanings(index: WordIndex | undefined, keys: string[]) {
  const [version, setVersion] = useState(0)
  const list = keys.join()
  useEffect(() => {
    if (!index || !list) return
    let isCurrent = true
    loadMeanings(index, list.split(',')).then(
      () => isCurrent && setVersion((version) => version + 1),
      (error) => console.error('加载释义时出错：', error),
    )
    return () => {
      isCurrent = false
    }
  }, [index, list])
  return version
}
