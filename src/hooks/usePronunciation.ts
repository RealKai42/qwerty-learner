import { pronunciationConfigAtom, pronunciationIsOpenAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { toEnglishAccent } from '@/utils/englishAccent'
import { kanaReading } from '@/utils/kana'
import { Howl } from 'howler'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useRef, useState } from 'react'

const pronunciationApi = 'https://dict.youdao.com/dictvoice?audio='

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

export function generateWordSoundSrc(word: string, pronunciation: Exclude<PronunciationType, false>, notation?: string): string {
  // Youdao rejects a slash. television/TV and aus/sprechen both 500.
  // Read the first spelling. The headword on screen is unchanged.
  const source = word.split('/')[0]
  const cleaned = spokenWord(source)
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

function playNow(howl: Howl) {
  // Howler would open a second player for it, which plays when it has loaded, whatever word it belongs to by then.
  if (howl.playing()) return
  // After a failed download, `load` gives it another player. Howler would still choose the first one, which has no sound.
  const players = getPlayers(howl)
  howl.play(players.length > 1 ? players.find(({ _node }) => _node && canBegin(_node))?._id : undefined)
  if (howl.state() !== 'loading') return
  // Howler now waits until all of the sound is there, which may never come. The browser itself plays it as soon as it can.
  for (const element of getElements(howl).filter(canBegin)) element.dispatchEvent(new Event('canplaythrough'))
}

/** The browser has been asked to play it, and has not answered. Howler can not stop a sound then. */
const isAboutToPlay = (howl: Howl) => (howl as unknown as { _playLock: boolean })._playLock

function createSound(src: string): Howl {
  return new Howl({ src: [src], html5: true, format: ['mp3'] })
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

function preloadSound(src: string) {
  if (preloaded?.src === src) return
  discardPreloadedSound()

  const howl = createSound(src)
  preloaded = { src, howl }
  // The word loads a failed sound again by itself, and handles the error.
  howl.once('loaderror', () => {
    if (preloaded?.howl === howl) discardPreloadedSound()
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

  // Youdao has らけっと but not ラケット. Retry a rejected notation as romaji.
  const [rejectedSrc, setRejectedSrc] = useState('')
  const [failedSrc, setFailedSrc] = useState('')
  const notationSrc = generateWordSoundSrc(word, type, notation)
  const src = notationSrc === rejectedSrc ? generateWordSoundSrc(word, type) : notationSrc

  const [sound, setSound] = useState<Howl | null>(null)
  /** Read the word as soon as its sound is there. */
  const isWantedRef = useRef(false)
  /** Stop the sound as soon as the browser says that it plays. Then read the word again, if that is wanted too. */
  const isUnwantedRef = useRef(false)

  // Every word gets its sound at once. Waiting for the first one to load would leave
  // the page silent when that request is slow or fails.
  useEffect(() => {
    if (!src) return

    const howl = (canUsePreloaded && takePreloadedSound(src)) || createSound(src)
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
      setFailedSrc(src)
      if (src === notationSrc) setRejectedSrc(src)
    })
    // A preloaded sound does not report that again.
    if (howl.state() === 'loaded') setFailedSrc('')
    setSound(howl)

    return () => {
      element?.removeEventListener('canplaythrough', playIfWanted)
      howl.off()
      howl.unload()
      setSound(null)
      setIsPlaying(false)
    }
    // The settings are applied to the sound below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  useEffect(() => {
    sound?.volume(pronunciationConfig.volume)
    sound?.rate(pronunciationConfig.rate)
  }, [pronunciationConfig.volume, pronunciationConfig.rate, sound])

  const play = useCallback(() => {
    if (!sound) return
    // Howler would wait by itself, and then nothing could take it back when a break begins.
    isWantedRef.current = isUnwantedRef.current || !isReadyToPlay(sound)
    if (!isWantedRef.current) playNow(sound)
  }, [sound])

  const stop = useCallback(() => {
    isWantedRef.current = false
    if (!sound) return
    // The sound of the word before is gone. It never says that it plays, and the new one would wait for that in silence.
    if (sound.state() === 'unloaded') return
    isUnwantedRef.current = isAboutToPlay(sound)
    if (!isUnwantedRef.current && sound.playing()) sound.stop()
  }, [sound])

  useEffect(() => {
    if (isPaused) stop()
  }, [isPaused, stop])

  /** When the practice begins or goes on. The user may have asked for the word just before, and a second reading would echo it. */
  const playUnlessPlaying = useCallback(() => {
    if (isUnwantedRef.current || !sound?.playing()) play()
  }, [sound, play])

  /**
   * Reads the word once more, for a mistake. A reading that is still going on, or still loading, is not cut off:
   * several mistakes in a row would only play the beginning again and again. Returns whether it has been read.
   */
  const playAgain = useCallback(() => {
    if (sound?.state() !== 'loaded' || sound.playing()) return false
    play()
    return true
  }, [sound, play])

  const isLoaded = useCallback(() => sound?.state() === 'loaded', [sound])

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

  // When the word changes, the word itself takes its sound first: effects of children run before this one.
  useEffect(() => {
    if (!src) discardPreloadedSound()
    else if (isTyping) preloadSound(src)
  }, [src, isTyping])

  useEffect(() => discardPreloadedSound, [])
}
