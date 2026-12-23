import { SoundIcon } from './SoundIcon'
import usePronunciationSound from '@/hooks/usePronunciation'
import type { Word } from '@/typings'
import { useCallback, useEffect, useImperativeHandle } from 'react'
import React from 'react'

/** The text to read aloud for a word. */
export function getPronunciationText(word: Word, lang: string): string {
  if (lang !== 'hapin') return word.name
  // 哈萨克语西里尔文字
  if (/[\u0400-\u04FF]/.test(word.notation || '')) return word.notation || ''
  // 哈萨克语老文字
  return word.trans[2]
}

export const WordPronunciationIcon = React.forwardRef<
  WordPronunciationIconRef,
  { word: Word; lang: string; className?: string; iconClassName?: string; autoPlay?: boolean; label?: string }
>(({ word, lang, className, iconClassName, autoPlay = false, label }, ref) => {
  const { play, stop, isPlaying } = usePronunciationSound(getPronunciationText(word, lang), undefined, word.notation)

  const playSound = useCallback(() => {
    stop()
    play()
  }, [play, stop])

  useEffect(() => {
    return stop
  }, [word, stop])

  useEffect(() => {
    // `play` is recreated when this word's Howl exists. Calling it then
    // queues playback if the file is still downloading.
    if (!autoPlay) return
    play()
  }, [autoPlay, play])

  useImperativeHandle(
    ref,
    () => ({
      play: playSound,
      isPlaying: () => isPlaying,
    }),
    [playSound, isPlaying],
  )

  return (
    <SoundIcon
      animated={isPlaying}
      onClick={playSound}
      className={`cursor-pointer text-gray-500 ${className}`}
      iconClassName={iconClassName}
      label={label}
    />
  )
})

WordPronunciationIcon.displayName = 'WordPronunciationIcon'

export type WordPronunciationIconRef = {
  play: () => void
  isPlaying: () => boolean
}
