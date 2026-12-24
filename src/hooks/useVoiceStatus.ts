import type { VoiceStatus } from '@/utils/englishVoice'
import { getVoiceStatus, subscribeToVoiceStatus } from '@/utils/englishVoice'
import { useSyncExternalStore } from 'react'

/** Whether this computer can read English. It is unknown until the first sentence, unless there is no English voice. */
export const useVoiceStatus = (): VoiceStatus => useSyncExternalStore(subscribeToVoiceStatus, getVoiceStatus)
