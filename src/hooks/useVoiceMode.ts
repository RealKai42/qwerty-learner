import type { VoiceMode } from '@/utils/sentenceVoice'
import { getVoiceMode, subscribeToVoiceMode } from '@/utils/sentenceVoice'
import { useSyncExternalStore } from 'react'

/** How sentences are read aloud on this computer. */
export const useVoiceMode = (): VoiceMode => useSyncExternalStore(subscribeToVoiceMode, getVoiceMode)
