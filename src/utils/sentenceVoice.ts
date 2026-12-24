import { speakEnglish, stopSpeaking } from './englishVoice'
import { getSpokenWords } from './spokenWords'
import { loadWords, playWords, stopWords, unloadWords } from './wordSounds'

export type VoiceStatus = 'unknown' | 'available' | 'unavailable'

type ReadOptions = { volume: number; rate: number; isBritish: boolean }

/** In milliseconds. After that, a voice of the system reads the sentence, and the words keep loading for the next time. */
const LOAD_TIMEOUT = 3000

let status: VoiceStatus = 'unknown'
const listeners = new Set<() => void>()

function setStatus(next: VoiceStatus) {
  if (status === next) return
  status = next
  listeners.forEach((listener) => listener())
}

export function subscribeToVoiceStatus(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const getVoiceStatus = () => status

let reading = 0
let timer = 0
/** The next sentence waits, so that it does not slow down the current one. */
let loading: Promise<unknown> = Promise.resolve()
/** Changes when the sounds are not needed any more. */
let visit = 0

export function stopSentence() {
  reading += 1
  window.clearTimeout(timer)
  stopWords()
  stopSpeaking()
}

/** Frees the sounds as well. */
export function unloadSentences() {
  visit += 1
  stopSentence()
  unloadWords()
}

/**
 * Reads a sentence, instead of the one before. Youdao has the words but not the sentences, so its
 * words are played one after another. A voice of the system reads the sentence if a word is missing.
 */
export function readSentence(text: string, options: ReadOptions) {
  stopSentence()
  const id = reading
  const words = getSpokenWords(text)
  const onStart = () => setStatus('available')

  let areReady = words.map(() => false)
  const start = () => {
    window.clearTimeout(timer)
    if (areReady.length > 0 && areReady.every(Boolean)) return playWords(words, options, onStart)
    speakEnglish(text, {
      ...options,
      onStart,
      onFailure: () => {
        // Most of the sentence is better than nothing.
        if (areReady.some(Boolean)) playWords(words, options, onStart)
        else setStatus('unavailable')
      },
    })
  }

  const sounds = loadWords(words, options.isBritish)
  loading = sounds
  let isStarted = false
  const startOnce = () => {
    if (isStarted || reading !== id) return
    isStarted = true
    start()
  }
  timer = window.setTimeout(startOnce, LOAD_TIMEOUT)
  sounds.then((result) => {
    areReady = result
    startOnce()
  })
}

/** Gets the words of a sentence, so that it starts without a delay. */
export function preloadSentence(text: string, isBritish: boolean) {
  const id = visit
  loading = loading.then(() => (visit === id ? loadWords(getSpokenWords(text), isBritish) : undefined))
}
