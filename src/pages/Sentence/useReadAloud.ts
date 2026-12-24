import { pronunciationConfigAtom } from '@/store'
import { Howl } from 'howler'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useRef } from 'react'

const API = 'https://dict.youdao.com/dictvoice?audio='

/** Youdao returns an error for quotation marks and parentheses. */
const getSource = (text: string, isBritish: boolean) =>
  `${API}${encodeURIComponent(text.replace(/["“”()]/g, ''))}&type=${isBritish ? 1 : 2}`

/** The voice of the system, for the sentences that Youdao does not have. */
function speakWithSystem(text: string, { volume, rate, isBritish }: { volume: number; rate: number; isBritish: boolean }) {
  const synth = window.speechSynthesis
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return
  const voices = synth.getVoices()
  const locale = isBritish ? 'en-GB' : 'en-US'
  const voice = voices.find(({ lang }) => lang.replace('_', '-') === locale) ?? voices.find(({ lang }) => lang.startsWith('en'))
  // A Chinese voice spells the words out.
  if (voices.length > 0 && !voice) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = voice?.lang ?? locale
  if (voice) utterance.voice = voice
  utterance.volume = volume
  utterance.rate = rate
  synth.speak(utterance)
}

/** Reads one sentence at a time. `preload` gets the next one, so that it starts without a delay. */
export type ReadAloud = {
  read: (text: string) => void
  /** Before the first key or click, browsers do not play anything. Then `readPending` reads it, unless something else was read. */
  readWhenAllowed: (text: string) => void
  readPending: () => void
  /** Which sentence `readCurrent` reads. */
  setCurrent: (text: string) => void
  readCurrent: () => void
  stop: () => void
  preload: (text: string) => void
}

const hasBeenActive = () => (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true

export function useReadAloud(): ReadAloud {
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)
  const configRef = useRef({ volume, rate, isBritish: type === 'uk' })
  configRef.current = { volume, rate, isBritish: type === 'uk' }
  const soundsRef = useRef(new Map<string, Howl>())
  const playingRef = useRef<string>()
  /** The sentence that plays as soon as it has loaded. */
  const waitingRef = useRef<string>()
  /** The sentence for `readPending`. */
  const pendingRef = useRef<string>()

  const play = useCallback((sound: Howl) => {
    sound.volume(configRef.current.volume)
    sound.rate(configRef.current.rate)
    sound.play()
  }, [])

  const stop = useCallback(() => {
    playingRef.current = undefined
    waitingRef.current = undefined
    pendingRef.current = undefined
    soundsRef.current.forEach((sound) => sound.stop())
    window.speechSynthesis?.cancel()
  }, [])

  const load = useCallback(
    (text: string) => {
      const sounds = soundsRef.current
      const old = sounds.get(text)
      if (old) return old
      const sound = new Howl({ src: [getSource(text, configRef.current.isBritish)], html5: true, format: ['mp3'] })
      sound.on('loaderror', () => {
        // Howler also reports errors of the audio device here, after the file has loaded.
        if (sound.state() === 'loaded') return
        if (playingRef.current === text) speakWithSystem(text, configRef.current)
        sound.unload()
        sounds.delete(text)
      })
      // Howler can start a sound twice that is told to play before it has loaded, so `read` leaves that to this.
      sound.on('load', () => {
        if (waitingRef.current !== text) return
        waitingRef.current = undefined
        if (!sound.playing()) play(sound)
      })
      // It could not be stopped while it was loading.
      sound.on('play', () => {
        if (playingRef.current !== text) sound.stop()
      })
      sounds.set(text, sound)
      // The current one and the next are enough.
      Array.from(sounds.entries())
        .slice(0, -3)
        .forEach(([key, unused]) => {
          if (key === playingRef.current) return
          unused.unload()
          sounds.delete(key)
        })
      return sound
    },
    [play],
  )

  const read = useCallback(
    (text: string) => {
      stop()
      playingRef.current = text
      const sound = load(text)
      if (sound.state() === 'loaded') play(sound)
      else waitingRef.current = text
    },
    [load, play, stop],
  )

  const readWhenAllowed = useCallback(
    (text: string) => {
      if (hasBeenActive()) return read(text)
      stop()
      pendingRef.current = text
    },
    [read, stop],
  )
  const readPending = useCallback(() => {
    if (pendingRef.current) read(pendingRef.current)
  }, [read])

  // Another accent has other files.
  useEffect(() => {
    const sounds = soundsRef.current
    return () => {
      stop()
      sounds.forEach((sound) => sound.unload())
      sounds.clear()
    }
  }, [type, stop])

  const currentRef = useRef('')
  const setCurrent = useCallback((text: string) => {
    currentRef.current = text
  }, [])
  const readCurrent = useCallback(() => {
    if (currentRef.current) read(currentRef.current)
  }, [read])

  return useMemo(
    () => ({ read, readWhenAllowed, readPending, setCurrent, readCurrent, stop, preload: load }),
    [load, read, readCurrent, readPending, readWhenAllowed, setCurrent, stop],
  )
}
