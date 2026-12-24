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
  /** Which sentence `readCurrent` reads. */
  setCurrent: (text: string) => void
  readCurrent: () => void
  stop: () => void
  preload: (text: string) => void
}

export function useReadAloud() {
  const { type, volume, rate } = useAtomValue(pronunciationConfigAtom)
  const configRef = useRef({ volume, rate, isBritish: type === 'uk' })
  configRef.current = { volume, rate, isBritish: type === 'uk' }
  const soundsRef = useRef(new Map<string, Howl>())
  const playingRef = useRef<string>()

  const stop = useCallback(() => {
    playingRef.current = undefined
    soundsRef.current.forEach((sound) => sound.stop())
    window.speechSynthesis?.cancel()
  }, [])

  const load = useCallback((text: string) => {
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
  }, [])

  const read = useCallback(
    (text: string) => {
      stop()
      playingRef.current = text
      const sound = load(text)
      sound.volume(configRef.current.volume)
      sound.rate(configRef.current.rate)
      sound.play()
    },
    [load, stop],
  )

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

  return useMemo(() => ({ read, setCurrent, readCurrent, stop, preload: load }), [load, read, readCurrent, setCurrent, stop])
}
