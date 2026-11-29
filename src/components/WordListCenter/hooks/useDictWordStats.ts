import { db } from '@/utils/db'
import { useEffect, useState } from 'react'

export type WordPracticeStat = {
  /** 完成练习的次数 */
  practiceCount: number
  /** 累计出错次数 */
  wrongCount: number
  /** 最近一次练习时间（秒级时间戳） */
  lastTime: number
}

/**
 * 汇总某个词库的单词练习情况，用于在单词列表里展示「练过几次 / 错了几次」。
 */
export function useDictWordStats(dictId: string) {
  const [stats, setStats] = useState<Map<string, WordPracticeStat>>(() => new Map())
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)

    db.wordRecords
      .where('dict')
      .equals(dictId)
      .toArray()
      .then((records) => {
        if (cancelled) return

        const next = new Map<string, WordPracticeStat>()
        for (const record of records) {
          const existed = next.get(record.word)
          if (existed) {
            existed.practiceCount += 1
            existed.wrongCount += record.wrongCount
            existed.lastTime = Math.max(existed.lastTime, record.timeStamp)
          } else {
            next.set(record.word, { practiceCount: 1, wrongCount: record.wrongCount, lastTime: record.timeStamp })
          }
        }

        setStats(next)
        setIsLoading(false)
      })
      .catch(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [dictId])

  return { stats, isLoading }
}
