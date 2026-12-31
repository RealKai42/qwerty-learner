import { SoundIcon } from './SoundIcon'
import type { TooltipProps } from '@/components/Tooltip'
import Tooltip from '@/components/Tooltip'
import usePronunciationSound from '@/hooks/usePronunciation'
import { getOwnDict } from '@/hooks/useWordAccent'
import type { LanguageType, Word } from '@/typings'
import { useCallback, useEffect, useImperativeHandle, useRef } from 'react'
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
    lang: LanguageType
    /** The dictionary of the word, for one that does not bring it along. */
    dictId?: string
    className?: string
    iconClassName?: string
    autoPlay?: boolean
    canUsePreloaded?: boolean
    /** While the practice of the word stands still. */
    isPaused?: boolean
    /** Whether to load the sound already. A long list waits until the user gets to the word. */
    canLoad?: boolean
    label?: string
    tooltip?: string
    hotkey?: string
    tooltipPlace?: Pick<TooltipProps, 'placement' | 'gap'>
    /** Told when the word cannot be read aloud, and when it can after all. Stays the same function. */
    onFailedChange?: (hasFailed: boolean) => void
  }
>(
  (
    {
      word,
      lang,
      dictId,
      className,
      iconClassName,
      autoPlay = false,
      canUsePreloaded = false,
      isPaused = false,
      canLoad = true,
      label,
      tooltip,
      hotkey,
      tooltipPlace,
      onFailedChange,
    },
    ref,
  ) => {
    const { t } = useTranslation()
    const { play, playUnlessPlaying, playAgain, stop, isPlaying, isLoaded, hasFailed, reload, isReady } = usePronunciationSound(
      canLoad ? getPronunciationText(word, lang) : '',
      // Beside other words, nothing would stop it.
      canUsePreloaded ? undefined : false,
      word.notation,
      canUsePreloaded,
      { language: lang, dict: dictId ?? getOwnDict(word) },
      isPaused,
    )

    // On a slow computer, a click can come before the sound that the pointer has asked for. The service may also turn that
    // sound down after the click, and then another one takes its place. The click waits until one of them plays, or none can.
    const isWaitingRef = useRef(false)
    const playSound = useCallback(() => {
      isWaitingRef.current = true
      if (!isReady) return
      stop()
      if (hasFailed) reload()
      play()
    }, [hasFailed, isReady, play, reload, stop])

    useEffect(() => {
      return stop
    }, [word, stop])

    useEffect(() => {
      return () => {
        isWaitingRef.current = false
      }
    }, [word])

    // A break takes the click back. It comes before the effect below, which would still play for it. A click during the break counts.
    useEffect(() => {
      if (isPaused) isWaitingRef.current = false
    }, [isPaused])

    useEffect(() => {
      if (!isReady) return
      // `play` is recreated when this word's Howl exists. Calling it then
      // queues playback if the file is still downloading.
      if (autoPlay || isWaitingRef.current) playUnlessPlaying()
    }, [autoPlay, isReady, playUnlessPlaying])

    useEffect(() => {
      if (isPlaying || hasFailed) isWaitingRef.current = false
    }, [isPlaying, hasFailed])

    useEffect(() => onFailedChange?.(hasFailed), [hasFailed, onFailedChange])

    /** Whether the word has been read since it came. */
    const hasPlayedRef = useRef(false)
    useEffect(() => {
      hasPlayedRef.current = false
    }, [word])
    useEffect(() => {
      if (isPlaying) hasPlayedRef.current = true
    }, [isPlaying])

    useImperativeHandle(
      ref,
      () => ({
        play: playSound,
        playAgain,
        stop: () => {
          isWaitingRef.current = false
          stop()
        },
        isPlaying: () => isPlaying,
        isLoaded,
        isExpected: () => autoPlay && !hasPlayedRef.current && !hasFailed,
      }),
      [playSound, playAgain, stop, isPlaying, isLoaded, autoPlay, hasFailed],
    )

    const icon = (
      <SoundIcon
        animated={isPlaying}
        onClick={playSound}
        className={`cursor-pointer text-muted-foreground ${className}`}
        iconClassName={iconClassName}
        error={hasFailed ? t('common.pronunciationFailed') : undefined}
        label={label}
      />
    )
    return tooltip ? (
      <Tooltip content={hasFailed ? t('common.pronunciationFailed') : tooltip} hotkey={hotkey} {...tooltipPlace}>
        {icon}
      </Tooltip>
    ) : (
      icon
    )
  },
)

Icon.displayName = 'WordPronunciationIcon'

export const WordPronunciationIcon = React.memo(Icon)

export type WordPronunciationIconRef = {
  play: () => void
  /** For a mistake. Does nothing while the word is still read, or not loaded, and then returns false. */
  playAgain: () => boolean
  stop: () => void
  isPlaying: () => boolean
  isLoaded: () => boolean
  /** Whether it will play by itself, and has not begun to. */
  isExpected: () => boolean
}
