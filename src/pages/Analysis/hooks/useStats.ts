import type { Stats } from '../stats/collect'
import { collectStats } from '../stats/collect'
import { useEffect, useState } from 'react'

/** `undefined` while the records are read, and `null` when they cannot be read. */
export function useStats() {
  const [stats, setStats] = useState<Stats | null>()

  useEffect(() => {
    let isStale = false
    collectStats()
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
  }, [])

  return stats
}
