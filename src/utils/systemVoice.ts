type SpeakOptions = {
  volume: number
  rate: number
  locale: string
  onStart?: () => void
  onEnd?: () => void
  onFailure?: () => void
  /** Something else cut it off: another text, the browser, or a rule that the user has to touch the page first. */
  onStop?: () => void
}

/** The effects and the old synthetic voices of macOS. Safari and Firefox list some of them first. */
const POOR_VOICES =
  /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Fred|Junior|Kathy|Ralph|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/

/** In milliseconds. A voice of the system starts at once, but one from the internet may never come. */
const START_TIMEOUT = 3000
/** In milliseconds. Browsers fill the list of voices only some time after it is asked for. */
const VOICES_TIMEOUT = 1000

const getSynth = () => (typeof SpeechSynthesisUtterance === 'undefined' ? undefined : window.speechSynthesis)
const getLocale = (voice: SpeechSynthesisVoice) => voice.lang.replace('_', '-').toLowerCase()

/** The voices for the language of the locale, such as `en-US`. The best one comes first. */
function sortVoices(voices: SpeechSynthesisVoice[], locale: string): SpeechSynthesisVoice[] {
  const wanted = locale.toLowerCase()
  const [language] = wanted.split('-')
  const getScore = (voice: SpeechSynthesisVoice) => {
    if (POOR_VOICES.test(voice.name)) return 0
    let score = 100
    if (getLocale(voice) === wanted) score += 20
    if (/natural/i.test(voice.name)) score += 10
    // Google cannot be reached everywhere.
    else if (!voice.localService) score -= 50
    if (/enhanced|premium/i.test(voice.name)) score += 5
    return score
  }
  return voices
    .filter((voice) => getLocale(voice).split('-')[0] === language)
    .map((voice) => ({ voice, score: getScore(voice) }))
    .sort((a, b) => b.score - a.score)
    .map(({ voice }) => voice)
}

/** Undefined if the browser does not tell. Some speak without a list of voices. */
export function hasVoice(locale: string): boolean | undefined {
  const synth = getSynth()
  if (!synth) return false
  const voices = synth.getVoices()
  return voices.length === 0 ? undefined : sortVoices(voices, locale).length > 0
}

/** Calls back when the list of voices changes, and once when it should be there. */
export function onVoicesChanged(callback: () => void): () => void {
  const synth = getSynth()
  synth?.addEventListener?.('voiceschanged', callback)
  const timer = window.setTimeout(callback, VOICES_TIMEOUT)
  return () => {
    window.clearTimeout(timer)
    synth?.removeEventListener?.('voiceschanged', callback)
  }
}

/** Voices from the internet that did not work the last time. The voices of the system come before them. */
const brokenVoices = new Set<string>()
let reading = 0
let timer = 0
// Chrome can forget an utterance that nothing refers to, and then its events never come.
let current: SpeechSynthesisUtterance | undefined
/** Whether something was cut off in this turn. The browser says at once that it is quiet. */
let hasJustCancelled = false
/** For the text that is read now, or waits for its voice. */
let onStop: (() => void) | undefined

export function stopSpeaking() {
  reading += 1
  window.clearTimeout(timer)
  current = undefined
  const synth = getSynth()
  if (!synth) return
  if (synth.speaking || synth.pending) {
    hasJustCancelled = true
    window.setTimeout(() => (hasJustCancelled = false), 0)
  }
  synth.cancel()
  const tell = onStop
  onStop = undefined
  tell?.()
}

let isUnlocked = false
/**
 * A phone speaks only once a touch has asked for it. A word that has to wait for the answer of the dictionary service would
 * be too late, so the touch itself says nothing first.
 */
export function unlockVoice() {
  const synth = getSynth()
  if (!synth || isUnlocked) return
  isUnlocked = true
  if (synth.speaking || synth.pending) return
  const silence = new SpeechSynthesisUtterance(' ')
  silence.volume = 0
  synth.speak(silence)
}

/** Reads a text with a voice of the system, instead of the one before. */
export function speakText(text: string, options: SpeakOptions) {
  const synth = getSynth()
  if (!synth) return options.onFailure?.()
  stopSpeaking()
  const id = reading
  onStop = options.onStop
  const fail = () => {
    onStop = undefined
    options.onFailure?.()
  }

  const speakWith = (voices: SpeechSynthesisVoice[]) => {
    const [voice, ...others] = voices
    // Another voice from the internet would most likely fail as well.
    const next = voice?.localService ? [] : others.filter(({ localService }) => localService)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = voice?.lang ?? options.locale
    if (voice) utterance.voice = voice
    utterance.volume = options.volume
    utterance.rate = options.rate

    let hasStarted = false
    const onFailure = () => {
      if (current !== utterance) return
      window.clearTimeout(timer)
      if (voice && !voice.localService) brokenVoices.add(voice.voiceURI)
      if (next.length === 0) {
        onStop = undefined
        stopSpeaking()
        return options.onFailure?.()
      }
      current = undefined
      synth.cancel()
      timer = window.setTimeout(() => speakWith(next), 0)
    }
    utterance.onstart = () => {
      if (current !== utterance) return
      hasStarted = true
      window.clearTimeout(timer)
      if (voice) brokenVoices.delete(voice.voiceURI)
      options.onStart?.()
    }
    // Some browsers have voices but no sound.
    utterance.onend = () => {
      if (!hasStarted) onFailure()
      else if (current === utterance) {
        onStop = undefined
        options.onEnd?.()
      }
    }
    utterance.onerror = ({ error }) => {
      // Before the first key or click, a browser may refuse. That says nothing about the voices.
      if (error !== 'canceled' && error !== 'interrupted' && error !== 'not-allowed') onFailure()
      else if (current === utterance && options.onStop) stopSpeaking()
    }
    current = utterance
    timer = window.setTimeout(onFailure, START_TIMEOUT)
    synth.speak(utterance)
  }

  const start = (isLastTry: boolean) => {
    if (reading !== id) return
    const all = synth.getVoices()
    const voices = sortVoices(all, options.locale)
    // The list can be empty at first, or have only some of the voices.
    if (voices.length === 0 && !isLastTry) return
    window.clearTimeout(timer)
    synth.removeEventListener?.('voiceschanged', onVoices)
    // A voice for another language spells the words out.
    if (all.length > 0 && voices.length === 0) return fail()
    const isBroken = ({ voiceURI }: SpeechSynthesisVoice) => brokenVoices.has(voiceURI)
    speakWith([...voices.filter((voice) => !isBroken(voice)), ...voices.filter(isBroken)])
  }
  const onVoices = () => start(false)

  if (sortVoices(synth.getVoices(), options.locale).length === 0) {
    synth.addEventListener?.('voiceschanged', onVoices)
    timer = window.setTimeout(() => start(true), VOICES_TIMEOUT)
  } else if (hasJustCancelled) {
    // Some browsers drop what is said in the same turn as `cancel`.
    timer = window.setTimeout(() => start(true), 0)
  } else start(true)
}
