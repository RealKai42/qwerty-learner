import type { SpokenWord } from './spokenWords'
import { getWordTiming } from './wordTimings'

/** The sound of one word from Youdao. */
type Clip = {
  key: string
  word: string
  audio: HTMLAudioElement
  /** Whether it can be played. */
  ready: Promise<boolean>
  giveUp: () => void
  isLoaded: boolean
  /** Undefined unless it failed. */
  failedAt?: number
}
type PlayOptions = { volume: number; rate: number; isBritish: boolean }

const API = 'https://dict.youdao.com/dictvoice?audio='
/** Two long sentences fit. */
const MAX_CLIPS = 48
/** In milliseconds. The network may be back by then. */
const RETRY_AFTER = 5000
/** In milliseconds, at normal speed. Single words fade out slowly, so the next one may begin during that. */
const OVERLAP = 40
/** In milliseconds. The end of a word can be a little later than estimated. */
const TAIL = 150
/** In milliseconds. A word that has not started by then is left out. */
const START_TIMEOUT = 1500

/** In milliseconds. */
const BUSY_INTERVAL = 10

/** The word that was used last is at the end. */
const clips = new Map<string, Clip>()
/** Elements that may play without a key or a click, which Safari allows for each of them separately. */
const freeAudios: HTMLAudioElement[] = []

/** Makes the elements usable for the words that start by a timer. To be called during the first key or click. */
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

function release(clip: Clip) {
  clips.delete(clip.key)
  clip.audio.pause()
  clip.audio.oncanplaythrough = null
  clip.audio.onerror = null
  clip.giveUp()
  // Also ends a download.
  clip.audio.removeAttribute('src')
  clip.audio.load()
  freeAudios.push(clip.audio)
}

function getClip(word: string, isBritish: boolean): Clip {
  const key = `${isBritish ? 1 : 2}:${word}`
  const old = clips.get(key)
  if (old && !(old.failedAt && Date.now() - old.failedAt > RETRY_AFTER)) {
    clips.delete(key)
    clips.set(key, old)
    return old
  }
  if (old) release(old)
  const audio = freeAudios.pop() ?? new Audio()
  let settle: (isReady: boolean) => void = () => undefined
  const ready = new Promise<boolean>((resolve) => (settle = resolve))
  const clip: Clip = { key, word, audio, ready, giveUp: () => settle(false), isLoaded: false }
  audio.oncanplaythrough = () => {
    clip.isLoaded = true
    settle(true)
  }
  audio.onerror = () => {
    clip.failedAt = Date.now()
    settle(false)
  }
  audio.preload = 'auto'
  audio.src = `${API}${encodeURIComponent(word)}&type=${isBritish ? 1 : 2}`
  audio.load()
  clips.set(key, clip)
  return clip
}

/** Loads the words, each of them once. Tells for each word whether it can be played. */
export function loadWords(words: SpokenWord[], isBritish: boolean): Promise<boolean[]> {
  const loading = words.map(({ word }) => getClip(word, isBritish).ready)
  Array.from(clips.values()).slice(0, -MAX_CLIPS).forEach(release)
  return Promise.all(loading)
}

export function unloadWords() {
  stopWords()
  Array.from(clips.values()).forEach(release)
}

let playing = 0
const timers = new Set<number>()

function wait(milliseconds: number, action: () => void) {
  const timer = window.setTimeout(() => {
    timers.delete(timer)
    action()
  }, Math.max(0, milliseconds))
  timers.add(timer)
  return timer
}

function rewind(audio: HTMLAudioElement) {
  audio.pause()
  if (audio.readyState > 0) audio.currentTime = 0
}

export function stopWords() {
  playing += 1
  timers.forEach((timer) => window.clearTimeout(timer))
  timers.clear()
  clips.forEach(({ audio }) => {
    audio.onplaying = null
    if (!audio.paused) rewind(audio)
  })
}

/**
 * Plays the loaded words one after another, and leaves out the others. Returns false if there are none.
 *
 * Every file has silence around the word. Browsers can neither cut Youdao's files nor start in the
 * middle of them, so each word starts early enough that its silence is over when the word before ends.
 */
export function playWords(words: SpokenWord[], { volume, rate, isBritish }: PlayOptions, onStart?: () => void) {
  stopWords()
  const id = playing
  const queue = words.map(({ word, pause }) => ({ clip: getClip(word, isBritish), pause })).filter(({ clip }) => clip.isLoaded)

  const playFrom = (index: number): void => {
    const item = queue[index]
    if (!item || playing !== id) return
    const { audio, word } = item.clip
    // The same word may still be at its end, and it has only one element.
    if (!audio.paused) return void wait(BUSY_INTERVAL, () => playFrom(index))
    const { trail, gain } = getWordTiming(word, isBritish, audio.duration * 1000)
    let isStarted = false

    const onPlaying = () => {
      if (isStarted || playing !== id) return
      isStarted = true
      window.clearTimeout(timeout)
      timers.delete(timeout)
      if (index === 0) onStart?.()
      const end = audio.duration * 1000 - trail
      const elapsed = audio.currentTime * 1000
      const next = queue[index + 1]
      wait((end + TAIL - elapsed) / rate, () => rewind(audio))
      if (!next) return
      const nextLead = getWordTiming(next.clip.word, isBritish, next.clip.audio.duration * 1000).lead
      wait((end + item.pause - OVERLAP - nextLead - elapsed) / rate, () => playFrom(index + 1))
    }
    const timeout = wait(START_TIMEOUT, () => {
      isStarted = true
      rewind(audio)
      playFrom(index + 1)
    })

    audio.volume = Math.min(1, volume * gain)
    audio.playbackRate = rate
    audio.onplaying = onPlaying
    audio.play().catch((error: DOMException) => {
      // Before the first key or click, nothing may play. The words after it would not either.
      if (playing === id && error.name === 'NotAllowedError') stopWords()
    })
  }
  playFrom(0)
  return queue.length > 0
}
