import { getPronunciationText } from '@/components/WordPronunciationIcon'
import { SoundPicture } from '@/components/WordPronunciationIcon/SoundIcon'
import { FOCUS_RING } from '@/components/ui/styles'
import usePronunciationSound from '@/hooks/usePronunciation'
import { getOwnDict } from '@/hooks/useWordAccent'
import { currentDictInfoAtom, phoneticConfigAtom, pronunciationIsOpenAtom } from '@/store'
import type { Word } from '@/typings'
import { stripPhoneticMarks } from '@/utils/phonetic'
import { useAtomValue } from 'jotai'
import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from 'react'
import { useTranslation } from 'react-i18next'

type PhoneSoundProps = {
  word: Word
  canAutoPlay: boolean
  /** While the practice stands still. */
  isPaused: boolean
  /** The phonetic gives away much of the spelling. */
  isPhoneticHidden: boolean
  /** The largest size of the phonetic, for a usual size of 1. */
  scale: number
  /** Told when the word cannot be read aloud, and when it can after all. Stays the same function. */
  onFailedChange: (hasFailed: boolean) => void
  /** The user asks for the sound. */
  onAsk: () => void
}

export type PhoneSoundRef = {
  play: () => void
  /** For a mistake. Does nothing while the word is still read, or not loaded, and then returns false. */
  playAgain: () => boolean
  isPlaying: () => boolean
  isLoaded: () => boolean
}

/** How the word sounds. One large button, because it is the one that the thumb goes to most. */
const PhoneSound = forwardRef<PhoneSoundRef, PhoneSoundProps>(
  ({ word, canAutoPlay, isPaused, isPhoneticHidden, scale, onFailedChange, onAsk }, ref) => {
    const { t } = useTranslation()
    const { language } = useAtomValue(currentDictInfoAtom)
    const phoneticConfig = useAtomValue(phoneticConfigAtom)
    const isOpen = useAtomValue(pronunciationIsOpenAtom)
    const { play, playUnlessPlaying, playAgain, stop, isPlaying, isLoaded, hasFailed, reload, isReady } = usePronunciationSound(
      isOpen ? getPronunciationText(word, language) : '',
      undefined,
      word.notation,
      true,
      { dict: getOwnDict(word) },
      isPaused,
    )

    useImperativeHandle(ref, () => ({ play, playAgain, isPlaying: () => isPlaying, isLoaded }), [play, playAgain, isPlaying, isLoaded])
    useEffect(() => onFailedChange(hasFailed), [hasFailed, onFailedChange])

    /** The user has asked for the sound. Another one may take its place before it plays. */
    const isWaitingRef = useRef(false)
    useEffect(() => stop, [word, stop])
    useEffect(
      () => () => {
        isWaitingRef.current = false
      },
      [word],
    )
    // A break takes the click back. It comes before the effect below, which would still play for it. A click during the break counts.
    useEffect(() => {
      if (isPaused) isWaitingRef.current = false
    }, [isPaused])
    useEffect(() => {
      if (isReady && (canAutoPlay || isWaitingRef.current)) playUnlessPlaying()
    }, [isReady, canAutoPlay, playUnlessPlaying])
    useEffect(() => {
      if (isPlaying || hasFailed) isWaitingRef.current = false
    }, [isPlaying, hasFailed])

    const phonetic =
      phoneticConfig.isOpen && !isPhoneticHidden && stripPhoneticMarks(phoneticConfig.type === 'uk' ? word.ukphone : word.usphone)
    const phoneticText = phonetic && `${t(phoneticConfig.type === 'uk' ? 'phonetic.uk' : 'phonetic.us')} [${phonetic}]`
    // A long one stays smaller, so that all of it is on show. A letter is about half as wide as it is high.
    const fontSize = `max(1em, min(${scale}em, (100vw - 7rem) / ${(phoneticText || '').length * 0.55}))`
    const text = phoneticText ? (
      <span className="truncate" style={scale > 1 ? { fontSize } : undefined}>
        {phoneticText}
      </span>
    ) : (
      <span className="truncate">{isOpen ? t('phone.listenAgain') : ''}</span>
    )
    const look =
      'flex h-11 min-w-0 items-center justify-center gap-2 rounded-lg px-3 text-base text-muted-foreground max-[340px]:gap-1.5 max-[340px]:px-1.5 max-[340px]:text-sm'
    if (!isOpen) return <p className={look}>{text}</p>

    return (
      <button
        type="button"
        aria-label={t('common.playPronunciation')}
        aria-description={hasFailed ? t('common.pronunciationFailed') : undefined}
        className={`${look} active:bg-accent ${FOCUS_RING}`}
        onClick={() => {
          onAsk()
          isWaitingRef.current = true
          stop()
          if (hasFailed) reload()
          play()
        }}
      >
        {text}
        <SoundPicture animated={isPlaying} error={hasFailed ? t('common.pronunciationFailed') : undefined} className="h-5 w-5 shrink-0" />
      </button>
    )
  },
)

PhoneSound.displayName = 'PhoneSound'

export default memo(PhoneSound)
