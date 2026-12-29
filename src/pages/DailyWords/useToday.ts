import { getDay, getNextDayAt } from '@/utils/clueGuess/rounds'
import { useEffect, useState } from 'react'

/** The day of the words, which changes at the same moment for everyone, also while the page is open. */
export function useToday(): string {
  const [day, setDay] = useState(() => getDay(Date.now()))
  useEffect(() => {
    const update = () => setDay(getDay(Date.now()))
    const now = Date.now()
    const timer = window.setTimeout(update, getNextDayAt(now) - now + 500)
    // A computer that sleeps does not count the time.
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [day])
  return day
}
