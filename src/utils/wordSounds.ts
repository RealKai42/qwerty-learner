import { getSpokenWords } from './spokenWords'
import type { LanguageType } from '@/typings'

/** The sound of one word from Youdao. */
type Clip = {
  key: string
  audio: HTMLAudioElement
  /** Undefined while it loads. */
  isLoaded?: boolean
  failedAt: number
}
type PlayOptions = { volume: number; rate: number; isBritish: boolean }

const API = 'https://dict.youdao.com/dictvoice?audio='
/** Two long sentences fit. */
const MAX_CLIPS = 48
/** In milliseconds. The network may be back by then. */
const RETRY_AFTER = 5000
/** In milliseconds. Youdao's sounds begin with some silence, in which the word before can end. */
const OVERLAP = 300

/** In English there are two accents instead. */
let language: LanguageType = 'en'
export function setWordLanguage(next: LanguageType) {
  language = next
}
const getSpoken = (word: string) => getSpokenWords(word, language)

/** The word that was used last is at the end. */
const clips = new Map<string, Clip>()
/** Elements that may play without a key or a click, which Safari allows for each of them separately. */
const freeAudios: HTMLAudioElement[] = []

/** Makes the elements usable for words that do not start with a key. To be called during the first key or click. */
export function unlockWordSounds() {
  if (!navigator.vendor?.startsWith('Apple')) return
  clips.forEach(({ audio }) => {
    audio.muted = true
    audio.play().catch(() => undefined)
    audio.pause()
    audio.muted = false
  })
  while (clips.size + freeAudios.length < MAX_CLIPS) {
    const audio = new Audio()
    audio.load()
    freeAudios.push(audio)
  }
}

function release({ key, audio }: Clip) {
  clips.delete(key)
  audio.pause()
  audio.oncanplaythrough = audio.onerror = audio.onended = null
  // Also ends a download.
  audio.removeAttribute('src')
  audio.load()
  freeAudios.push(audio)
}

function getClip(word: string, isBritish: boolean): Clip {
  const voice = language !== 'en' ? `le=${language}` : `type=${isBritish ? 1 : 2}`
  const key = `${voice}:${word}`
  const old = clips.get(key)
  if (old && !(old.isLoaded === false && Date.now() - old.failedAt > RETRY_AFTER)) {
    clips.delete(key)
    clips.set(key, old)
    return old
  }
  if (old) release(old)
  const audio = freeAudios.pop() ?? new Audio()
  const clip: Clip = { key, audio, failedAt: 0 }
  audio.oncanplaythrough = () => {
    if (clip.isLoaded) return
    clip.isLoaded = true
    if (waiting?.clip === clip) waiting.onSettled()
  }
  audio.onerror = () => {
    // It has loaded, so Youdao has the word, but the audio device fails. The element is of no use until it loads again.
    if (clip.isLoaded) {
      if (playing === clip) playing = undefined
      release(clip)
      return
    }
    clip.isLoaded = false
    clip.failedAt = Date.now()
    if (waiting?.clip === clip) waiting.onSettled()
  }
  audio.preload = 'auto'
  audio.src = `${API}${encodeURIComponent(word)}&${voice}`
  audio.load()
  clips.set(key, clip)
  Array.from(clips.values()).slice(0, -MAX_CLIPS).forEach(release)
  return clip
}

/** Loads the words of a sentence, so that each of them plays without a delay. */
export function preloadWords(sentence: string, isBritish: boolean) {
  sentence.split(/\s+/).forEach((word) => getSpoken(word).forEach((part) => getClip(part, isBritish)))
}

export const hasLoadedWords = () => Array.from(clips.values()).some(({ isLoaded }) => isLoaded)

/** The clip that plays as soon as it has loaded. */
let waiting: { clip: Clip; onSettled: () => void } | undefined
let playing: Clip | undefined
let playId = 0
const endTimers = new Set<number>()

function rewind({ audio }: Clip) {
  audio.pause()
  if (audio.readyState > 0) audio.currentTime = 0
}

export function stopWord() {
  playId += 1
  waiting = undefined
  playing = undefined
  endTimers.forEach((timer) => window.clearTimeout(timer))
  endTimers.clear()
  clips.forEach((clip) => !clip.audio.paused && rewind(clip))
}

/** Plays a word of a sentence. The word before gets a moment to end. `onSettled` tells whether Youdao has the word. */
export function playWord(word: string, options: PlayOptions, onSettled: (hasSound: boolean) => void) {
  playParts(getSpoken(word), options, onSettled)
}

/** Plays all words of a text. `onEnd` tells whether Youdao has any of them, unless something else was played before the end. */
export function playText(text: string, options: PlayOptions, onEnd: (hasSound: boolean) => void) {
  let hasAny = false
  const onSettled = (hasSound: boolean) => {
    hasAny ||= hasSound
  }
  playParts(text.split(/\s+/).flatMap(getSpoken), options, onSettled, () => onEnd(hasAny))
}

function playParts(parts: string[], { volume, rate, isBritish }: PlayOptions, onSettled: (hasSound: boolean) => void, onEnd?: () => void) {
  playId += 1
  const id = playId
  const last = playing
  if (last) last.audio.onended = null
  playing = undefined
  waiting = undefined

  const playFrom = (index: number): void => {
    if (playId !== id) return
    if (index >= parts.length) return onEnd?.()
    const clip = getClip(parts[index], isBritish)
    const { audio } = clip
    if (clip.isLoaded === undefined) {
      waiting = { clip, onSettled: () => playFrom(index) }
      return
    }
    waiting = undefined
    onSettled(clip.isLoaded)
    if (!clip.isLoaded) return playFrom(index + 1)

    if (last && index === 0 && last !== clip && !last.audio.paused) {
      const timer = window.setTimeout(() => {
        endTimers.delete(timer)
        // The element may belong to another word by now.
        if (playing !== last && clips.get(last.key) === last) rewind(last)
      }, OVERLAP / rate)
      endTimers.add(timer)
    }
    // The same word once more starts over.
    if (!audio.paused || audio.currentTime > 0) rewind(clip)
    playing = clip
    audio.volume = volume
    audio.playbackRate = rate
    audio.onended = () => playFrom(index + 1)
    audio.play().catch(() => undefined)
  }
  playFrom(0)
}

export function unloadWords() {
  stopWord()
  Array.from(clips.values()).forEach(release)
}
