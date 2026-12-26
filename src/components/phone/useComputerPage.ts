import { isLargeScreen } from '@/hooks/useIsPhone'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { useSetAtom } from 'jotai'

/** Changes a tablet to the page of a computer, for a keyboard that is connected. Missing where that page has no room. */
export function useComputerPage(): (() => void) | undefined {
  const setHasStarted = useSetAtom(hasStartedOnPhoneAtom)
  return isLargeScreen() && window.innerWidth > 600 ? () => setHasStarted(false) : undefined
}
