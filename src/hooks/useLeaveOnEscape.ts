import { isDialogOpen } from '@/utils/hotkeys'
import { useHotkeys } from 'react-hotkeys-hook'

/** Esc closes the menu or dialog on top first, and leaves the page after that. */
export function useLeaveOnEscape(onLeave: () => void) {
  useHotkeys('esc', (event) => {
    if (!event.defaultPrevented && !isDialogOpen()) onLeave()
  })
}
