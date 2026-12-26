import { preloadPages } from '@/pages'
import { mixWithMusic } from '@/pages/Typing/phone/allowSound'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { useSetAtom } from 'jotai'
import { useEffect } from 'react'

/** What every practice page of a phone does when it opens. */
export function usePhonePractice() {
  const setHasStarted = useSetAtom(hasStartedOnPhoneAtom)
  useEffect(() => {
    setHasStarted(true)
    mixWithMusic()
    // Some browsers keep the records longer then. It is not a promise.
    navigator.storage?.persist?.().catch(() => undefined)
    // What is on show comes first.
    const timer = window.setTimeout(preloadPages, 1000)
    return () => window.clearTimeout(timer)
  }, [setHasStarted])
}
