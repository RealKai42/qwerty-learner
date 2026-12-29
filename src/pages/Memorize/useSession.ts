import type { CardWord, DaySummary, PlanSettings, Session } from '@/utils/memorize'
import { loadSession, readSummary } from '@/utils/memorize'
import { toDay } from '@/utils/review/schedule'
import { useCallback, useEffect, useRef, useState } from 'react'

export type LoadedSession = Session & { summary: DaySummary }

/** The words to do now. They are chosen again when the settings change and, until the user has begun, on another day. */
export function useSession(settings: PlanSettings, isReady: boolean, isPlaying: boolean) {
  const [session, setSession] = useState<LoadedSession>()
  const [hasFailed, setHasFailed] = useState(false)
  /** Only the last call counts. */
  const callRef = useRef(0)
  const cancel = useCallback(() => void callRef.current++, [])

  const load = useCallback(
    async (isMore = false) => {
      const call = ++callRef.current
      setHasFailed(false)
      try {
        const loaded = await loadSession(isMore ? { ...settings, hasFresh: true } : settings, { isMore })
        const summary = await readSummary(settings)
        if (call !== callRef.current) return undefined
        const session = { ...loaded, summary }
        setSession(session)
        return session
      } catch (error) {
        console.error('Failed to load the words to memorize:', error)
        if (call === callRef.current) setHasFailed(true)
        return undefined
      }
    },
    [settings],
  )

  const clear = useCallback(() => setSession(undefined), [])

  useEffect(() => {
    if (isReady) load()
    return cancel
  }, [isReady, load, cancel])

  /** Goes back to these words. Chosen again, they could be others, because more were asked than the day has. */
  const reopen = useCallback(
    (words: readonly CardWord[]) => {
      cancel()
      setSession((session) => session && { ...session, words: [...words], today: toDay(new Date()) })
    },
    [cancel],
  )

  const day = session?.today
  useEffect(() => {
    if (isPlaying || day === undefined) return
    const onVisible = () => {
      if (document.visibilityState === 'visible' && toDay(new Date()) !== day) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [isPlaying, day, load])

  return { session, hasFailed, load, clear, reopen }
}
