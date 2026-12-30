import { useStableCallback } from './useStableCallback'
import { pronunciationConfigAtom, pronunciationIsOpenAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { toEnglishAccent } from '@/utils/englishAccent'
import { kanaReading } from '@/utils/kana'
import { hasVoice, speakText, stopSpeaking, unlockVoice } from '@/utils/systemVoice'
import { Howl } from 'howler'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

const pronunciationApi = 'https://dict.youdao.com/dictvoice?audio='

/** Youdao has only some of the words of these languages. A voice of the system reads the others. */
const VOICE_LOCALES: Partial<Record<Exclude<PronunciationType, false>, string>> = { de: 'de-DE', ko: 'ko-KR' }

/** When a voice could not read a word, for each language. */
const voiceFailedAt = new Map<string, number>()
/** A voice that has just failed is not asked again for this long, in milliseconds. Every word would wait for it in silence. */
const VOICE_REST = 60_000

/** The voice that can read words of this type when Youdao has no sound. */
const getVoiceLocale = (type: PronunciationType) => {
  const locale = type && VOICE_LOCALES[type]
  if (!locale || hasVoice(locale) === false) return undefined
  return Date.now() - (voiceFailedAt.get(locale) ?? -Infinity) > VOICE_REST ? locale : undefined
}

/** In German dictionaries, "der/die Bekannte" and "mit etw. vertraut sein". */
const GERMAN_SHORT_FORMS: Record<string, string> = {
  'etw.': 'etwas',
  'jm.': 'jemandem',
  'jmdm.': 'jemandem',
  'jn.': 'jemanden',
  'jmdn.': 'jemanden',
}
const readGerman = (word: string) =>
  word.replace(/^(der|die|das)\/(?:der|die|das) /, '$1 ').replace(/(?:etw|jm|jmdm|jn|jmdn)\./g, (short) => GERMAN_SHORT_FORMS[short])

/** What is read of a word. */
function toSpoken(word: string, type: PronunciationType): string {
  // Youdao rejects a slash, as in television/TV. Read the first spelling. The headword on screen is unchanged.
  return spokenWord((type === 'de' ? readGerman(word) : word).split('/')[0])
}

// Youdao returns HTTP 500 for parentheses, quotation marks, and an encoded "&".
// Apostrophes inside a word, as in "don't", still pronounce.
function spokenWord(word: string): string {
  // Youdao has "b and b" but rejects "B and B".
  const withoutAmpersand = word.includes('&') ? word.replace(/&/g, ' and ').toLowerCase() : word
  const withoutMarks = withoutAmpersand.replace(/[()（）「」"“”]/g, '')
  const withoutLooseQuotes = withoutMarks.replace(/['‘’]+/g, (marks, offset, text) => {
    const before = text[offset - 1] ?? ''
    const after = text[offset + marks.length] ?? ''
    if (/[A-Za-z]/.test(before) && /[A-Za-z]/.test(after)) return marks
    return ''
  })
  // Youdao rejects a space before ! or ?. "goodbye !" and "Auf Wiedersehen !"
  // return 500. "goodbye!" and "Auf Wiedersehen!" return 200.
  return withoutLooseQuotes
    .replace(/\s+/g, ' ')
    .replace(/ ([!?])/g, '$1')
    .trim()
}

/** A German noun without its article. Youdao has "Tisch" more often than "der Tisch". */
const withoutArticle = (word: string, type: PronunciationType) =>
  type === 'de' ? readGerman(word).replace(/^(?:der|die|das) (?=\p{Lu})/u, '') : word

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

export function generateWordSoundSrc(word: string, pronunciation: Exclude<PronunciationType, false>, notation?: string): string {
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
    case 'hapin':
    case 'kk':
      return `${pronunciationApi}${spoken}&le=ru` // 有道不支持哈萨克语, 暂时用俄语发音兜底
    case 'id':
      return `${pronunciationApi}${spoken}&le=id`
    case 'ko':
      return `${pronunciationApi}${spoken}&le=ko`
    default:
      return ''
  }
}

/** Howler has no other way to them. */
const getElements = (howl: Howl) =>
  (howl as unknown as { _sounds: { _node?: HTMLAudioElement }[] })._sounds.flatMap(({ _node }) => (_node ? [_node] : []))

/** A sound that has been stopped may only have its first moment until it plays again. Safari does not load the rest before. */
const canBegin = ({ readyState }: HTMLAudioElement) => readyState >= HTMLMediaElement.HAVE_METADATA

const isReadyToPlay = (howl: Howl) => howl.state() === 'loaded' && getElements(howl).some(canBegin)

function playNow(howl: Howl) {
  // Howler would open a second player for it, which plays when it has loaded, whatever word it belongs to by then.
  if (howl.playing()) return
  howl.play()
  if (howl.state() !== 'loading') return
  // Howler now waits until all of the sound is there, which may never come. The browser itself plays it as soon as it can.
  for (const element of getElements(howl).filter(canBegin)) element.dispatchEvent(new Event('canplaythrough'))
}

/** The browser has been asked to play it, and has not answered. Howler can not stop a sound then. */
const isAboutToPlay = (howl: Howl) => (howl as unknown as { _playLock: boolean })._playLock

/** Words that Youdao does not have, and that a voice reads. Asking for them again would only take time. */
const missingSounds = new Set<string>()

/** The sound to begin with, and the one to try when Youdao does not have it. `whole` is the one with the article, once it is known to be missing. */
function chooseSounds(word: string, type: PronunciationType, notation?: string): { src: string; fallback: string; whole?: string } {
  const src = generateWordSoundSrc(word, type, notation)
  // Youdao has らけっと but not ラケット. Retry a rejected notation as romaji.
  const other = generateWordSoundSrc(withoutArticle(word, type), type)
  const fallback = other === src ? '' : other
  // A voice reads all of it.
  if (fallback && missingSounds.has(src) && !getVoiceLocale(type)) return { src: fallback, fallback: '', whole: src }
  return { src, fallback }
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

function preloadSound({ src, fallback }: { src: string; fallback: string }, isForVoice: boolean) {
  if (preloaded?.src === src || missingSounds.has(src)) return
  discardPreloadedSound()

  const howl = createSound(src)
  preloaded = { src, howl }
  // The word loads a failed sound again by itself, and handles the error.
  howl.once('loaderror', () => {
    if (isForVoice || fallback) missingSounds.add(src)
    if (preloaded?.howl !== howl) return
    discardPreloadedSound()
    if (fallback && !isForVoice) preloadSound({ src: fallback, fallback: '' }, false)
  })
}

/** Hands the sound over. From then on, the caller unloads it. */
function takePreloadedSound(src: string): Howl | null {
  if (preloaded?.src !== src) return null
  const { howl } = preloaded
  preloaded = null
  return howl
}

/**
 * `canUsePreloaded` is for the word in practice only. Elsewhere, it would take the sound away from that word.
 * `isEnglish` is for words that may be on show while another language is practiced.
 * `isPaused` is for a break in the practice of the word. It ends a reading, also one that still waits for its sound. A user
 * who asks for the word during the break hears it once, even when words are repeated.
 */
export default function usePronunciationSound(
  word: string,
  isLoop?: boolean,
  notation?: string,
  canUsePreloaded = false,
  isEnglish = false,
  isPaused = false,
) {
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const type = isEnglish ? toEnglishAccent(pronunciationConfig.type) : pronunciationConfig.type
  const loop = !isPaused && (typeof isLoop === 'boolean' ? isLoop : pronunciationConfig.isLoop)
  const loopRef = useRef(loop)
  loopRef.current = loop
  const [isPlaying, setIsPlaying] = useState(false)

  const [rejectedSrc, setRejectedSrc] = useState('')
  const [failedSrc, setFailedSrc] = useState('')
  // Chosen once for each word: what is known about the sounds changes while it is on show.
  const sounds = useMemo(() => chooseSounds(word, type, notation), [word, type, notation])
  const src = sounds.fallback && sounds.src === rejectedSrc ? sounds.fallback : sounds.src
  /** The next sound to try, or nothing when this is the last one. */
  const fallback = src === sounds.src ? sounds.fallback : ''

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
    const onFailure = () => {
      onStopped()
      missingSoundRef.current = null
      const locale = type && VOICE_LOCALES[type]
      if (locale) voiceFailedAt.set(locale, Date.now())
      if (fallback) return setRejectedSrc(src)
      missingSounds.delete(src)
      setFailedSrc(src)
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
      onFailure,
      onStop: onStopped,
    })
    if (!hasFound) onFailure()
  })

  // Every word gets its sound at once. Waiting for the first one to load would leave
  // the page silent when that request is slow or fails.
  useEffect(() => {
    if (!src) return

    const isMissing = missingSounds.has(src) && getVoiceLocale(type) !== undefined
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
      if (getVoiceLocale(type)) {
        missingSounds.add(src)
        missingSoundRef.current = howl
        if (!isWantedRef.current) return
        isWantedRef.current = false
        speak()
        return
      }
      setFailedSrc(src)
      if (fallback) setRejectedSrc(src)
      // The next time, a German noun begins without its article. When nothing can be loaded, that says nothing about the noun.
      if (fallback && type === 'de') missingSounds.add(src)
      else if (!fallback) missingSounds.delete(sounds.whole ?? sounds.src)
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
  const reload = useCallback(() => sound?.load(), [sound])

  /** `play` does nothing before the sound is there, which is one render after it is asked for. */
  return { play, playUnlessPlaying, playAgain, stop, isPlaying, isLoaded, hasFailed, reload, isReady: sound !== null }
}

/**
 * Loads the pronunciation of the next word, so that it plays without a delay.
 *
 * Pass `isTyping` as false until practice starts: at the first key, Howler loads every existing
 * sound again to unlock it, which would be a second request. A pause keeps the loaded sound.
 */
export function usePreloadPronunciationSound(word: string | undefined, notation: string | undefined, isTyping: boolean) {
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const isOpen = useAtomValue(pronunciationIsOpenAtom)
  const src = word && isOpen ? generateWordSoundSrc(word, pronunciationConfig.type, notation) : ''
  const getSounds = useStableCallback(() => {
    const sounds = chooseSounds(word ?? '', pronunciationConfig.type, notation)
    // The romaji of a Japanese word is only seldom needed.
    return pronunciationConfig.type === 'de' ? sounds : { ...sounds, fallback: '' }
  })

  // When the word changes, the word itself takes its sound first: effects of children run before this one.
  useEffect(() => {
    if (!src) discardPreloadedSound()
    else if (isTyping) preloadSound(getSounds(), getVoiceLocale(pronunciationConfig.type) !== undefined)
  }, [src, isTyping, pronunciationConfig.type, getSounds])

  useEffect(() => discardPreloadedSound, [])
}
