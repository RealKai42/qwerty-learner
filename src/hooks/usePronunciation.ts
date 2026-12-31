import { useStableCallback } from './useStableCallback'
import { type WordSource, useWordAccent } from './useWordAccent'
import { pronunciationConfigAtom, pronunciationIsOpenAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { kanaReading } from '@/utils/kana'
import { SITE_SOUND_LANGUAGES, toSoundFile, toSpoken, toTwin } from '@/utils/spokenWord'
import { hasVoice, speakText, stopSpeaking, unlockVoice } from '@/utils/systemVoice'
import { Howl } from 'howler'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const pronunciationApi = 'https://dict.youdao.com/dictvoice?audio='

/** Youdao has only some of the words of these languages. A voice of the system reads the others. */
const VOICE_LOCALES: Partial<Record<Exclude<PronunciationType, false>, string>> = {
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
  // The dictionary has the spelling of Portugal. The voices of Brazil sound different.
  pt: 'pt-PT',
  'pt-br': 'pt-BR',
  id: 'id-ID',
  ko: 'ko-KR',
  ru: 'ru-RU',
}

/** The voice that can read words of this type when Youdao has no sound. */
const getVoiceLocale = (type: PronunciationType) => {
  const locale = type && VOICE_LOCALES[type]
  return locale && hasVoice(locale) !== false ? locale : undefined
}

type VoiceOptions = Omit<Parameters<typeof speakText>[1], 'locale'>

/** For a click on a word that may have to wait for its voice. */
export const prepareVoice = (type: PronunciationType) => void (getVoiceLocale(type) && unlockVoice())

/** Reads the word with a voice of the system. Returns false if there is none for its language. */
export function speakWord(word: string, type: PronunciationType, options: VoiceOptions): boolean {
  const locale = getVoiceLocale(type)
  if (!locale) return false
  speakText(toSpoken(word, type), { ...options, locale })
  return true
}

/** The address of a sound that is on this site. */
const getOwnSound = (spoken: string, type: string) => `${import.meta.env.BASE_URL}sounds/${type}/${toSoundFile(spoken)}`

function generateWordSoundSrc(word: string, pronunciation: Exclude<PronunciationType, false>, notation?: string): string {
  const cleaned = toSpoken(word, pronunciation)
  if (!cleaned) return ''
  const spoken = pronunciation === 'romaji' ? kanaReading(cleaned, notation) : cleaned

  switch (pronunciation) {
    case 'uk':
      return `${pronunciationApi}${spoken}&type=1`
    case 'us':
      return `${pronunciationApi}${spoken}&type=2`
    case 'romaji':
      return `${pronunciationApi}${spoken}&le=jap`
    case 'zh':
      return `${pronunciationApi}${spoken}&le=zh`
    case 'ja':
      return `${pronunciationApi}${spoken}&le=jap`
    case 'de':
      return `${pronunciationApi}${spoken}&le=de`
    case 'fr':
      return `${pronunciationApi}${spoken}&le=fr`
    case 'es':
      return `${pronunciationApi}${spoken}&le=es`
    case 'it':
      return `${pronunciationApi}${spoken}&le=it`
    case 'pt':
      return `${pronunciationApi}${spoken}&le=pt`
    // Youdao only has the accent of Portugal.
    case 'pt-br':
      return getOwnSound(spoken, 'pt-br')
    case 'hapin':
    case 'kk':
      return `${pronunciationApi}${spoken}&le=ru` // 有道不支持哈萨克语, 暂时用俄语发音兜底
    case 'ru':
      return `${pronunciationApi}${spoken}&le=ru`
    case 'id':
      return `${pronunciationApi}${spoken}&le=id`
    case 'ko':
      return `${pronunciationApi}${spoken}&le=ko`
    default:
      return ''
  }
}

/** Howler has no other way to them. */
const getPlayers = (howl: Howl) => (howl as unknown as { _sounds: { _id: number; _node?: HTMLAudioElement }[] })._sounds

const getElements = (howl: Howl) => getPlayers(howl).flatMap(({ _node }) => (_node ? [_node] : []))

/** A sound that has been stopped may only have its first moment until it plays again. Safari does not load the rest before. */
const canBegin = ({ readyState }: HTMLAudioElement) => readyState >= HTMLMediaElement.HAVE_METADATA

const isReadyToPlay = (howl: Howl) => howl.state() === 'loaded' && getElements(howl).some(canBegin)

/**
 * Many files do not say how long they are. WebKit can then report a length of 0 when it is ready to play one, and Howler takes
 * the sound for one that is already over. Without an end, it waits until the browser says that the sound has ended.
 */
function playWithoutLength(howl: Howl) {
  if (howl.duration() === 0) Object.assign(howl, { _sprite: { __default: [0, Infinity] } })
}

function playNow(howl: Howl) {
  // Howler would open a second player for it, which plays when it has loaded, whatever word it belongs to by then.
  if (howl.playing()) return
  playWithoutLength(howl)
  // After a failed download, `load` gives it another player. Howler would still choose the first one, which has no sound.
  const players = getPlayers(howl)
  howl.play(players.length > 1 ? players.find(({ _node }) => _node && canBegin(_node))?._id : undefined)
  if (howl.state() !== 'loading') return
  // Howler now waits until all of the sound is there, which may never come. The browser itself plays it as soon as it can.
  for (const element of getElements(howl).filter(canBegin)) element.dispatchEvent(new Event('canplaythrough'))
}

/** The browser has been asked to play it, and has not answered. Howler can not stop a sound then. */
const isAboutToPlay = (howl: Howl) => (howl as unknown as { _playLock: boolean })._playLock

/**
 * Sounds that Youdao does not have. Asking for them again would only take time. A request can also fail for once, so where
 * this site may have the word, its sound stays here only while the one of this site can be loaded in its place.
 */
const missingSounds = new Set<string>()

/**
 * `replaced` is the sound of Youdao, for a word that this site may have a sound of too. `isTwin` is for a word that only this
 * site can read: its file is always there, so when it can not be loaded, the request has failed for once.
 */
type Sounds = { src: string; fallback: string; replaced?: string; isTwin?: boolean }

/** The sound of this site for a word whose letters can be read in two ways, or for an exam answer. Nothing for other words. */
function getTwinSoundSrc(word: string, type: PronunciationType, notation?: string): string {
  if (notation && (type === 'us' || type === 'uk')) return getOwnSound(word, 'en')
  const twin = toTwin(type, notation)
  return twin ? getOwnSound(twin, 'ru') : ''
}

/** The sound to begin with, and the one to try when Youdao does not have it. */
function chooseSounds(word: string, type: PronunciationType, notation?: string): Sounds {
  // There is no word while its sound is not wanted.
  const twin = word && getTwinSoundSrc(word, type, notation)
  if (twin) return { src: twin, fallback: '', isTwin: true }
  const src = generateWordSoundSrc(word, type, notation)
  if (type && SITE_SOUND_LANGUAGES.has(type) && src) {
    const own = getOwnSound(toSpoken(word, type), type)
    return missingSounds.has(src) ? { src: own, fallback: '', replaced: src } : { src, fallback: own, replaced: src }
  }
  // Youdao has らけっと but not ラケット. Retry a rejected notation as romaji.
  const romaji = generateWordSoundSrc(word, type)
  return { src, fallback: romaji === src ? '' : romaji }
}

/** The addresses of the sound, the best one first, for a list that plays a word by itself. */
export function getSoundSources(word: string, type: PronunciationType, notation?: string): string[] {
  const { src, fallback, replaced = '' } = chooseSounds(word, type, notation)
  // What Youdao did not have a moment ago may only have failed for once.
  return Array.from(new Set([src, fallback, replaced])).filter(Boolean)
}

function createSound(src: string, isMissing = false): Howl {
  return new Howl({ src: [src], html5: true, format: ['mp3'], preload: !isMissing })
}

/**
 * The sound of the next word. Browsers do not cache Youdao's files, so the word has to play
 * this very sound: a second one for the same address would download the file again.
 */
let preloaded: { src: string; howl: Howl } | null = null

function discardPreloadedSound() {
  preloaded?.howl.unload()
  preloaded = null
}

function preloadSound({ src, fallback, replaced }: Sounds, isForVoice: boolean) {
  if (preloaded?.src === src || missingSounds.has(src)) return
  discardPreloadedSound()

  const howl = createSound(src)
  preloaded = { src, howl }
  // The word loads a failed sound again by itself, and handles the error.
  howl.once('loaderror', () => {
    if (isForVoice || fallback) missingSounds.add(src)
    else if (replaced) missingSounds.delete(replaced)
    if (preloaded?.howl !== howl) return
    discardPreloadedSound()
    if (fallback) preloadSound({ src: fallback, fallback: '', replaced }, isForVoice)
  })
}

/** Hands the sound over. From then on, the caller unloads it. */
function takePreloadedSound(src: string): Howl | null {
  if (preloaded?.src !== src) return null
  const { howl } = preloaded
  // It has just failed, and Howler is about to say so. The word would be too late to hear that, and stay silent for good.
  if (getElements(howl).some(({ error }) => error)) {
    discardPreloadedSound()
    return null
  }
  preloaded = null
  return howl
}

/**
 * `canUsePreloaded` is for the word in practice only. Elsewhere, it would take the sound away from that word.
 * `source` is for words that may be on show while another dictionary is practiced, or that come from several ones.
 * `isPaused` is for a break in the practice of the word. It ends a reading, also one that still waits for its sound. A user
 * who asks for the word during the break hears it once, even when words are repeated.
 */
export default function usePronunciationSound(
  word: string,
  isLoop?: boolean,
  notation?: string,
  canUsePreloaded = false,
  source?: WordSource,
  isPaused = false,
) {
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const type = useWordAccent(source)
  const loop = !isPaused && (typeof isLoop === 'boolean' ? isLoop : pronunciationConfig.isLoop)
  const loopRef = useRef(loop)
  loopRef.current = loop
  const [isPlaying, setIsPlaying] = useState(false)

  const [rejectedSrc, setRejectedSrc] = useState('')
  const [failedSrc, setFailedSrc] = useState('')
  // Chosen once for each word: what is known about the sounds changes while it is on show.
  const [round, setRound] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const sounds = useMemo(() => chooseSounds(word, type, notation), [word, type, notation, round])
  const src = sounds.fallback && sounds.src === rejectedSrc ? sounds.fallback : sounds.src
  /** The next sound to try, or nothing when this is the last one. */
  const fallback = src === sounds.src ? sounds.fallback : ''

  /** Asks Youdao again, for a word that this site has no sound of. */
  const startAgain = useCallback((replaced: string) => {
    missingSounds.delete(replaced)
    setRejectedSrc('')
    setRound((count) => count + 1)
  }, [])

  const [sound, setSound] = useState<Howl | null>(null)
  /** Read the word as soon as its sound is there. */
  const isWantedRef = useRef(false)
  /** Stop the sound as soon as the browser says that it plays. Then read the word again, if that is wanted too. */
  const isUnwantedRef = useRef(false)

  /** The sound that Youdao does not have. The voice of the system reads the word instead. */
  const missingSoundRef = useRef<Howl | null>(null)
  /** The reading by the voice that goes on now. Another word on the page can cut it off. */
  const readingRef = useRef<object | null>(null)
  const latestRef = useRef(pronunciationConfig)
  latestRef.current = pronunciationConfig

  const stopVoice = useCallback(() => {
    if (!readingRef.current) return
    readingRef.current = null
    stopSpeaking()
    setIsPlaying(false)
  }, [])
  // It stays the same, so that `play` changes with the sound only: whoever waits for the sound plays it then.
  const speak = useStableCallback(() => {
    const { volume, rate } = latestRef.current
    const reading = {}
    readingRef.current = reading
    const onStopped = () => {
      if (readingRef.current !== reading) return
      readingRef.current = null
      setIsPlaying(false)
    }
    const hasFound = speakWord(word, type, {
      volume,
      rate,
      onStart: () => {
        setFailedSrc('')
        setIsPlaying(true)
      },
      onEnd: () => {
        onStopped()
        if (loopRef.current) speak()
      },
      onFailure: () => {
        onStopped()
        missingSoundRef.current = null
        missingSounds.delete(src)
        setFailedSrc(src)
      },
      onStop: onStopped,
    })
    if (!hasFound) onStopped()
  })

  // Every word gets its sound at once. Waiting for the first one to load would leave
  // the page silent when that request is slow or fails.
  useEffect(() => {
    if (!src) return

    const isMissing = missingSounds.has(src) && getVoiceLocale(type) !== undefined
    // The voice reads the word this time. The next time, it may have been a request that failed for once.
    if (isMissing && (sounds.replaced || sounds.isTwin)) missingSounds.delete(src)
    if (isMissing && sounds.replaced) missingSounds.delete(sounds.replaced)
    const howl = (canUsePreloaded && takePreloadedSound(src)) || createSound(src, isMissing)
    const onStopped = () => setIsPlaying(false)
    howl.on('play', () => {
      if (isUnwantedRef.current) stopAndPlayIfWanted()
      else setIsPlaying(true)
    })
    howl.on('end', (id) => {
      onStopped()
      isWantedRef.current = isWantedRef.current || loopRef.current
      // A short word can be over before the browser has said that it plays.
      isUnwantedRef.current = howl.playing(id) && isAboutToPlay(howl)
      if (!isUnwantedRef.current) stopAndPlayIfWanted(id)
    })
    howl.on('pause', onStopped)
    howl.on('stop', onStopped)
    howl.on('playerror', () => {
      onStopped()
      if (isUnwantedRef.current) stopAndPlayIfWanted()
    })
    isWantedRef.current = false
    isUnwantedRef.current = false
    missingSoundRef.current = isMissing ? howl : null
    const playIfWanted = () => {
      if (!isWantedRef.current || isUnwantedRef.current || !isReadyToPlay(howl)) return
      isWantedRef.current = false
      playNow(howl)
    }
    const stopAndPlayIfWanted = (id?: number) => {
      isUnwantedRef.current = false
      if (howl.playing(id)) howl.stop(id)
      playIfWanted()
    }
    howl.on('load', () => {
      setFailedSrc('')
      playIfWanted()
    })
    // The first key or touch makes Howler load the file once more, and it does not report that.
    const [element] = getElements(howl)
    element?.addEventListener('canplaythrough', playIfWanted)
    howl.on('loaderror', () => {
      // Howler also reports errors of the audio device here, after the file has loaded.
      if (howl.state() === 'loaded') return
      if (!fallback && sounds.replaced) {
        if (sounds.src === src && !isMissing) return startAgain(sounds.replaced)
        missingSounds.delete(sounds.replaced)
      }
      if (!fallback && getVoiceLocale(type)) {
        if (!sounds.replaced && !sounds.isTwin) missingSounds.add(src)
        missingSoundRef.current = howl
        if (!isWantedRef.current) return
        isWantedRef.current = false
        speak()
        return
      }
      setFailedSrc(src)
      if (!fallback) return
      setRejectedSrc(src)
      if (sounds.replaced) missingSounds.add(src)
    })
    // A preloaded sound does not report that again.
    if (howl.state() === 'loaded') setFailedSrc('')
    setSound(howl)

    return () => {
      element?.removeEventListener('canplaythrough', playIfWanted)
      stopVoice()
      howl.off()
      howl.unload()
      setSound(null)
      setIsPlaying(false)
    }
    // The settings are applied to the sound below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  useEffect(() => {
    if (!getVoiceLocale(type)) return
    window.addEventListener('touchend', unlockVoice, { once: true, capture: true })
    return () => window.removeEventListener('touchend', unlockVoice, { capture: true })
  }, [type])

  useEffect(() => {
    sound?.volume(pronunciationConfig.volume)
    sound?.rate(pronunciationConfig.rate)
  }, [pronunciationConfig.volume, pronunciationConfig.rate, sound])

  const play = useCallback(() => {
    if (!sound) return
    if (missingSoundRef.current === sound) return speak()
    // Howler would wait by itself, and then nothing could take it back when a break begins.
    isWantedRef.current = isUnwantedRef.current || !isReadyToPlay(sound)
    if (!isWantedRef.current) playNow(sound)
  }, [sound, speak])

  const stop = useCallback(() => {
    isWantedRef.current = false
    stopVoice()
    if (!sound) return
    // The sound of the word before is gone. It never says that it plays, and the new one would wait for that in silence.
    if (sound.state() === 'unloaded') return
    isUnwantedRef.current = isAboutToPlay(sound)
    if (!isUnwantedRef.current && sound.playing()) sound.stop()
  }, [sound, stopVoice])

  useEffect(() => {
    if (isPaused) stop()
  }, [isPaused, stop])

  /** When the practice begins or goes on. The user may have asked for the word just before, and a second reading would echo it. */
  const playUnlessPlaying = useCallback(() => {
    if (readingRef.current) return
    if (isUnwantedRef.current || !sound?.playing()) play()
  }, [sound, play])

  /**
   * Reads the word once more, for a mistake. A reading that is still going on, or still loading, is not cut off:
   * several mistakes in a row would only play the beginning again and again. Returns whether it has been read.
   */
  const playAgain = useCallback(() => {
    if (!sound) return false
    if (missingSoundRef.current === sound ? readingRef.current : sound.state() !== 'loaded' || sound.playing()) return false
    play()
    return true
  }, [sound, play])

  const isLoaded = useCallback(() => sound !== null && (missingSoundRef.current === sound || sound.state() === 'loaded'), [sound])

  const hasFailed = src !== '' && failedSrc === src
  // Howler does not load a failed file again when it is played.
  const reload = useCallback(() => (sounds.replaced ? startAgain(sounds.replaced) : sound?.load()), [sound, sounds, startAgain])

  /** `play` does nothing before the sound is there, which is one render after it is asked for. */
  return { play, playUnlessPlaying, playAgain, stop, isPlaying, isLoaded, hasFailed, reload, isReady: sound !== null }
}

/**
 * Loads the pronunciation of the next word, so that it plays without a delay.
 *
 * Pass `isTyping` as false until practice starts: at the first key, Howler loads every existing
 * sound again to unlock it, which would be a second request. A pause keeps the loaded sound.
 */
export function usePreloadPronunciationSound(
  word: string | undefined,
  notation: string | undefined,
  isTyping: boolean,
  source?: WordSource,
) {
  const type = useWordAccent(source)
  const isOpen = useAtomValue(pronunciationIsOpenAtom)
  const src = word && isOpen ? getTwinSoundSrc(word, type, notation) || generateWordSoundSrc(word, type, notation) : ''
  const getSounds = useStableCallback(() => {
    const sounds = chooseSounds(word ?? '', type, notation)
    // The romaji of a Japanese word is only seldom needed.
    return type === 'romaji' ? { ...sounds, fallback: '' } : sounds
  })

  // When the word changes, the word itself takes its sound first: effects of children run before this one.
  useEffect(() => {
    if (!src) discardPreloadedSound()
    else if (isTyping) preloadSound(getSounds(), getVoiceLocale(type) !== undefined)
  }, [src, isTyping, type, getSounds])

  useEffect(() => discardPreloadedSound, [])
}
