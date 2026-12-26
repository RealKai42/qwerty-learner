import type { Stats } from '../stats/collect'
import { collectStats } from '../stats/collect'
import { useEffect, useState } from 'react'

/** With a year, only the records of it count. `undefined` while the records are read, and `null` when they cannot be read. */
export function useStats(year?: number) {
  const [stats, setStats] = useState<Stats | null>()

  useEffect(() => {
    let isStale = false
    collectStats(year)
      .then((newStats) => {
        if (!isStale) setStats(newStats)
      })
      .catch((error) => {
        console.error('Failed to read the practice records:', error)
        if (!isStale) setStats(null)
      })
    return () => {
      isStale = true
    }
  }, [year])

  return stats
}
