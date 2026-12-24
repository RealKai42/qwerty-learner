export type VoiceStatus = 'unknown' | 'available' | 'unavailable'

type SpeakOptions = { volume: number; rate: number; isBritish: boolean }

/** The effects and the old synthetic voices of macOS. Safari and Firefox list some of them first. */
const POOR_VOICES =
  /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Kathy|Ralph|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/

/** In milliseconds. A voice of the system starts at once, but one from the internet may never come. */
const START_TIMEOUT = 3000
/** In milliseconds. Browsers fill the list of voices only some time after it is asked for. */
const VOICES_TIMEOUT = 1000

const getSynth = () => (typeof SpeechSynthesisUtterance === 'undefined' ? undefined : window.speechSynthesis)
const getLocale = (voice: SpeechSynthesisVoice) => voice.lang.replace('_', '-').toLowerCase()

/** The best English voice comes first. */
export function sortEnglishVoices(voices: SpeechSynthesisVoice[], isBritish: boolean): SpeechSynthesisVoice[] {
  const locale = isBritish ? 'en-gb' : 'en-us'
  const getScore = (voice: SpeechSynthesisVoice) => {
    if (POOR_VOICES.test(voice.name)) return 0
    let score = 100
    if (getLocale(voice) === locale) score += 20
    if (/natural/i.test(voice.name)) score += 10
    // Google cannot be reached everywhere.
    else if (!voice.localService) score -= 50
    if (/enhanced|premium/i.test(voice.name)) score += 5
    return score
  }
  return voices
    .filter((voice) => /^en\b/.test(getLocale(voice)))
    .map((voice) => ({ voice, score: getScore(voice) }))
    .sort((a, b) => b.score - a.score)
    .map(({ voice }) => voice)
}

let status: VoiceStatus = 'unknown'
let isWatching = false
const listeners = new Set<() => void>()

function setStatus(next: VoiceStatus) {
  if (status === next) return
  status = next
  listeners.forEach((listener) => listener())
}

function checkVoices() {
  const voices = getSynth()?.getVoices() ?? []
  // Some browsers have no list and speak anyway.
  if (voices.length === 0) return
  const hasEnglish = sortEnglishVoices(voices, false).length > 0
  if (!hasEnglish) setStatus('unavailable')
  else if (status === 'unavailable') setStatus('unknown')
}

/** Tells whether this computer can read English. Asking also makes the browser load its voices. */
export function subscribeToVoiceStatus(listener: () => void) {
  listeners.add(listener)
  if (!isWatching) {
    isWatching = true
    const synth = getSynth()
    if (synth) {
      // Old versions of Safari do not have this event.
      synth.addEventListener?.('voiceschanged', checkVoices)
      checkVoices()
    } else setStatus('unavailable')
  }
  return () => void listeners.delete(listener)
}

export const getVoiceStatus = () => status

/** A voice from the internet that did not work is not tried again. */
const brokenVoices = new Set<string>()
let reading = 0
let timer = 0
// Chrome can forget an utterance that nothing refers to, and then its events never come.
let current: SpeechSynthesisUtterance | undefined

export function stopSpeaking() {
  reading += 1
  window.clearTimeout(timer)
  current = undefined
  getSynth()?.cancel()
}

/** Reads an English text with a voice of the system, instead of the one before. */
export function speakEnglish(text: string, options: SpeakOptions) {
  const synth = getSynth()
  if (!synth) return setStatus('unavailable')
  const isBusy = synth.speaking || synth.pending
  stopSpeaking()
  const id = reading

  const speakWith = (voices: SpeechSynthesisVoice[]) => {
    const [voice, ...others] = voices
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = voice?.lang ?? (options.isBritish ? 'en-GB' : 'en-US')
    if (voice) utterance.voice = voice
    utterance.volume = options.volume
    utterance.rate = options.rate

    const onFailure = () => {
      if (current !== utterance) return
      window.clearTimeout(timer)
      if (voice && !voice.localService) brokenVoices.add(voice.voiceURI)
      // The other voices of the system would fail as well.
      const next = voice?.localService ? [] : others.filter(({ localService }) => localService)
      if (next.length === 0) return setStatus('unavailable')
      synth.cancel()
      timer = window.setTimeout(() => speakWith(next), 0)
    }
    utterance.onstart = () => {
      if (current !== utterance) return
      window.clearTimeout(timer)
      setStatus('available')
    }
    utterance.onerror = ({ error }) => {
      // Before the first key or click, a browser may refuse. That says nothing about the voices.
      if (error !== 'canceled' && error !== 'interrupted' && error !== 'not-allowed') onFailure()
    }
    current = utterance
    timer = window.setTimeout(onFailure, START_TIMEOUT)
    synth.speak(utterance)
  }

  const start = () => {
    if (reading !== id) return
    window.clearTimeout(timer)
    synth.removeEventListener?.('voiceschanged', start)
    const all = synth.getVoices()
    const voices = sortEnglishVoices(all, options.isBritish).filter(({ voiceURI }) => !brokenVoices.has(voiceURI))
    // A Chinese voice spells the words out.
    if (all.length > 0 && voices.length === 0) return setStatus('unavailable')
    speakWith(voices)
  }

  if (synth.getVoices().length === 0 && status === 'unknown') {
    synth.addEventListener?.('voiceschanged', start)
    timer = window.setTimeout(start, VOICES_TIMEOUT)
  } else if (isBusy) {
    // Some browsers drop what is said in the same turn as `cancel`.
    timer = window.setTimeout(start, 0)
  } else start()
}
