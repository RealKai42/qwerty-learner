import { generateWordSoundSrc } from '@/hooks/usePronunciation'
import { pronunciationConfigAtom } from '@/store'
import { useAtomValue } from 'jotai'
import { useCallback } from 'react'

/**
 * 列表里的轻量发音：只按需创建一个 Audio 播放，避免每一行都挂一个 Howl 实例。
 */
export function useQuickPronunciation() {
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)

  return useCallback(
    (word: string) => {
      const src = generateWordSoundSrc(word, pronunciationConfig.type)
      if (!src) return

      const audio = new Audio(src)
      audio.volume = Math.min(1, Math.max(0, pronunciationConfig.volume))
      if (pronunciationConfig.rate) audio.playbackRate = pronunciationConfig.rate
      void audio.play().catch(() => undefined)
    },
    [pronunciationConfig.rate, pronunciationConfig.type, pronunciationConfig.volume],
  )
}
