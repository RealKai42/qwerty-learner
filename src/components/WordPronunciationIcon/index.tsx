import { SoundIcon } from './SoundIcon'
import Tooltip from '@/components/Tooltip'
import usePronunciationSound from '@/hooks/usePronunciation'
import type { Word } from '@/typings'
import { useCallback, useEffect, useImperativeHandle } from 'react'
import React from 'react'
import { useTranslation } from 'react-i18next'

/** The text to read aloud for a word. */
export function getPronunciationText(word: Word, lang: string): string {
  if (lang !== 'hapin') return word.name
  // 哈萨克语西里尔文字
  if (/[\u0400-\u04FF]/.test(word.notation || '')) return word.notation || ''
  // 哈萨克语老文字
  return word.trans[2]
}

/** Its props stay the same while a word is typed, so that a letter does not render the icon. */
const Icon = React.forwardRef<
  WordPronunciationIconRef,
  {
    word: Word
    lang: string
    className?: string
    iconClassName?: string
    autoPlay?: boolean
    canUsePreloaded?: boolean
    /** Whether to load the sound already. A long list waits until the user gets to the word. */
    canLoad?: boolean
    label?: string
    tooltip?: string
  }
>(({ word, lang, className, iconClassName, autoPlay = false, canUsePreloaded = false, canLoad = true, label, tooltip }, ref) => {
  const { t } = useTranslation()
  const { play, stop, isPlaying, hasFailed, reload } = usePronunciationSound(
    canLoad ? getPronunciationText(word, lang) : '',
    undefined,
    word.notation,
    canUsePreloaded,
  )

  const playSound = useCallback(() => {
    stop()
    if (hasFailed) reload()
    play()
  }, [hasFailed, play, reload, stop])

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

  const icon = (
    <SoundIcon
      animated={isPlaying}
      onClick={playSound}
      className={`cursor-pointer text-gray-500 ${className}`}
      iconClassName={iconClassName}
      error={hasFailed ? t('common.pronunciationFailed') : undefined}
      label={label}
    />
  )
  return tooltip ? <Tooltip content={hasFailed ? t('common.pronunciationFailed') : tooltip}>{icon}</Tooltip> : icon
})

Icon.displayName = 'WordPronunciationIcon'

export const WordPronunciationIcon = React.memo(Icon)

export type WordPronunciationIconRef = {
  play: () => void
  isPlaying: () => boolean
}
