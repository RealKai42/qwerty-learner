import { useBackToPractice } from '@/hooks/useBackToPractice'
import { useLeaveOnEscape } from '@/hooks/useLeaveOnEscape'

/** Goes to practice, as on the other pages that open from it. */
export function useLeaveWithEscape() {
  useLeaveOnEscape(useBackToPractice())
}
