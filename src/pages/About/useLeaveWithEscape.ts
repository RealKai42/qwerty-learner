import { isDialogOpen } from '@/utils/hotkeys'
import { useHotkeys } from 'react-hotkeys-hook'
import { useNavigate } from 'react-router-dom'

/** Goes to practice, as on the other pages that open from it. */
export function useLeaveWithEscape() {
  const navigate = useNavigate()
  useHotkeys('esc', () => {
    // The dialog closes first.
    if (!isDialogOpen()) navigate('/')
  })
}
