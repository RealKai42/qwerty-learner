import type { VoiceStatus } from '@/utils/sentenceVoice'
import { getVoiceStatus, subscribeToVoiceStatus } from '@/utils/sentenceVoice'
import { useSyncExternalStore } from 'react'

/** Whether the last sentence could be read aloud. */
export const useVoiceStatus = (): VoiceStatus => useSyncExternalStore(subscribeToVoiceStatus, getVoiceStatus)
