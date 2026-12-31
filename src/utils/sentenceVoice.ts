import { hasVoice, speakText, stopSpeaking } from './systemVoice'
import { hasLoadedWords, playText, playWord, preloadWords, setWordLanguage, stopWord, unloadWords } from './wordSounds'
import type { LanguageType } from '@/typings'

/**
 * How sentences are read: as a whole by a voice of the system, or else word by word with the sounds
 * of Youdao, which does not have sentences. The user can also choose the words. It is unknown until the first sentence.
 */
export type VoiceMode = 'unknown' | 'sentences' | 'words' | 'unavailable'

type ReadOptions = { volume: number; rate: number; isBritish: boolean; onEnd?: () => void }

const LOCALES: Partial<Record<LanguageType, string>> = {
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-PT',
  id: 'id-ID',
  ko: 'ko-KR',
  ru: 'ru-RU',
}
let locale = 'en-US'
/** Whether sentences in the language can be read. */
export const hasSentenceVoice = (language: LanguageType) => LOCALES[language] !== undefined

/** In milliseconds. Browsers fill the list of voices only some time after it is asked for. */
const VOICES_TIMEOUT = 1000
/** In milliseconds. A voice that failed, most likely one from the internet, may work again later. */
const RETRY_AFTER = 5 * 60 * 1000

let mode: VoiceMode = 'unknown'
let failedAt: number | undefined
/** How many words in a row had no sound. */
let missedCount = 0
let isPrepared = false
/** Whether the user has chosen to hear the words, also where a voice could read the sentences. */
let isWordChosen = false
/** For the sentence that still waits for a voice. */
let onNoVoiceYet: (() => void) | undefined
const listeners = new Set<() => void>()

function setMode(next: VoiceMode) {
  if (mode === next) return
  mode = next
  listeners.forEach((listener) => listener())
}

const isByWord = () => mode === 'words' || mode === 'unavailable'

/** Also makes the browser load its voices. */
export function subscribeToVoiceMode(listener: () => void) {
  listeners.add(listener)
  if (!isPrepared) {
    isPrepared = true
    hasVoice(locale)
    window.setTimeout(() => {
      if (mode !== 'unknown' || hasVoice(locale) !== false) return
      const onNoVoice = onNoVoiceYet
      stopSentence()
      setMode('words')
      // The user has begun already. Waiting any longer would only leave out more words.
      onNoVoice?.()
    }, VOICES_TIMEOUT)
  }
  return () => void listeners.delete(listener)
}
export const getVoiceMode = () => mode

/** Another language has other voices, and other sounds of words. */
export function setVoiceLanguage(language: LanguageType, isBrazilian = false) {
  const next = isBrazilian ? 'pt-BR' : (LOCALES[language] ?? 'en-US')
  setWordLanguage(language)
  if (next === locale) return
  stopReading()
  locale = next
  failedAt = undefined
  missedCount = 0
  setMode(isWordChosen || hasVoice(locale) === false ? 'words' : 'unknown')
}

/** Chooses how to read from now on. */
export function setIsWordChosen(isChosen: boolean) {
  if (isWordChosen === isChosen) return
  stopReading()
  isWordChosen = isChosen
  missedCount = 0
  // The next sentence shows whether this computer can read it.
  setMode(isChosen || failedAt !== undefined || hasVoice(locale) === false ? 'words' : 'unknown')
}

/** Stops a sentence. A single word is over soon. */
export function stopSentence() {
  onNoVoiceYet = undefined
  stopSpeaking()
}

export function stopReading() {
  stopSentence()
  stopWord()
}

/** Frees the sounds as well. */
export function unloadSounds() {
  stopReading()
  unloadWords()
}

/** Reads a sentence, instead of the one before. `onNoVoice` is called when it has to be read word by word. */
export function readSentence(text: string, options: ReadOptions, onNoVoice: () => void) {
  stopSentence()
  const canRetry = hasVoice(locale) === true && (failedAt === undefined || Date.now() - failedAt > RETRY_AFTER)
  if (isWordChosen || (isByWord() && !canRetry)) return onNoVoice()
  stopWord()
  onNoVoiceYet = onNoVoice
  speakText(text, {
    ...options,
    locale: locale === 'en-US' && options.isBritish ? 'en-GB' : locale,
    onStart: () => {
      onNoVoiceYet = undefined
      // While a slow voice was on its way, the user may have typed some words.
      stopWord()
      failedAt = undefined
      setMode('sentences')
    },
    onFailure: () => {
      onNoVoiceYet = undefined
      // Without any voice, one that is added later can be used at once.
      if (hasVoice(locale) !== false) failedAt = Date.now()
      setMode('words')
      onNoVoice()
    },
  })
}

/**
 * Reads a sentence that nobody types. Without a voice for it, its words come one after the other. `onEnd` tells whether there was
 * any sound, and is not called when something else is read instead.
 */
export function readText(text: string, options: Omit<ReadOptions, 'onEnd'>, onEnd: (hasSound: boolean) => void) {
  readSentence(text, { ...options, onEnd: () => onEnd(true) }, () => {
    preloadWords(text, options.isBritish)
    playText(text, options, onEnd)
  })
}

/** Reads one word of a sentence, unless sentences are read as a whole. */
export function readWord(word: string, options: ReadOptions) {
  if (!isByWord()) return
  playWord(word, options, (hasSound) => {
    missedCount = hasSound ? 0 : missedCount + 1
    if (hasSound) setMode('words')
    // Youdao lacks few English words, so the network is gone. Of other languages it lacks many.
    else if ((missedCount >= 2 && locale === 'en-US') || !navigator.onLine || !hasLoadedWords()) setMode('unavailable')
  })
}
