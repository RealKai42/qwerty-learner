import { useStableCallback } from '@/hooks/useStableCallback'
import { useEffect } from 'react'

/** After so many mistakes in a word, its meaning is there to help: some words sound the same. */
export const MISTAKES_TO_MEANING = 1
/** After so many, the ear alone will not get there. The word is shown, and typed once from sight. */
export const MISTAKES_TO_ANSWER = 3
/** How long a word that was not on show stays with its meaning once it is finished, in milliseconds. */
export const ANSWER_PAUSE = 1000

/** A sound that takes longer does not come in time, in milliseconds. The word is asked for by its meaning then. */
const MAX_SOUND_LOAD = 5000

/** The silence before a word is read once more by itself, in milliseconds. After the last one, the user asks for it. */
const REPEAT_GAPS = [3000, 6000]
const CHECK_TIME = 250

type RepeatOptions = {
  /** Whether the user has heard the word and not begun to type it. */
  isWaiting: boolean
  /** Whether the word is still read. */
  isPlaying: () => boolean
  /** Returns whether it is read now. */
  playAgain: () => boolean
}

/** Reads a word again while the user does not begin with it. `turn` is another value for each word. */
export function useListeningRepeat(turn: unknown, { isWaiting, ...voice }: RepeatOptions) {
  const isPlaying = useStableCallback(voice.isPlaying)
  const playAgain = useStableCallback(voice.playAgain)

  useEffect(() => {
    if (!isWaiting) return
    let count = 0
    let quietSince = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      if (isPlaying()) {
        quietSince = now
        return
      }
      if (now - quietSince < REPEAT_GAPS[count] || !playAgain()) return
      quietSince = now
      count += 1
      if (count >= REPEAT_GAPS.length) window.clearInterval(timer)
    }, CHECK_TIME)
    return () => window.clearInterval(timer)
  }, [turn, isWaiting, isPlaying, playAgain])
}

type LateSoundOptions = {
  /** Whether the word should be read by now. */
  isWaiting: boolean
  isLoaded: () => boolean
  onLate: () => void
}

/** Tells when the sound of a word does not come, although the request has not failed. `turn` is another value for each word. */
export function useLateSound(turn: unknown, { isWaiting, ...sound }: LateSoundOptions) {
  const isLoaded = useStableCallback(sound.isLoaded)
  const onLate = useStableCallback(sound.onLate)

  useEffect(() => {
    if (!isWaiting) return
    const timer = window.setTimeout(() => !isLoaded() && onLate(), MAX_SOUND_LOAD)
    return () => window.clearTimeout(timer)
  }, [turn, isWaiting, isLoaded, onLate])
}
