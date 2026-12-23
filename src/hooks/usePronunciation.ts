import { pronunciationConfigAtom } from '@/store'
import type { PronunciationType } from '@/typings'
import { kanaReading } from '@/utils/kana'
import { Howl } from 'howler'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'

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

export default function usePronunciationSound(word: string, isLoop?: boolean, notation?: string) {
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)
  const loop = useMemo(() => (typeof isLoop === 'boolean' ? isLoop : pronunciationConfig.isLoop), [isLoop, pronunciationConfig.isLoop])
  const [isPlaying, setIsPlaying] = useState(false)

  // Youdao has らけっと but not ラケット. Retry a rejected notation as romaji.
  const [rejectedSrc, setRejectedSrc] = useState('')
  const [failedSrc, setFailedSrc] = useState('')
  const notationSrc = generateWordSoundSrc(word, pronunciationConfig.type, notation)
  const src = notationSrc === rejectedSrc ? generateWordSoundSrc(word, pronunciationConfig.type) : notationSrc

  const [sound, setSound] = useState<Howl | null>(null)

  // Every word gets its sound at once. Waiting for the first one to load would leave
  // the page silent when that request is slow or fails.
  useEffect(() => {
    if (!src) return

    const howl = new Howl({
      src: [src],
      html5: true,
      format: ['mp3'],
      loop,
      volume: pronunciationConfig.volume,
      rate: pronunciationConfig.rate,
      onplay: () => setIsPlaying(true),
      onend: () => setIsPlaying(false),
      onpause: () => setIsPlaying(false),
      onstop: () => setIsPlaying(false),
      onplayerror: () => setIsPlaying(false),
      onload: () => setFailedSrc(''),
      onloaderror: () => {
        // Howler also reports errors of the audio device here, after the file has loaded.
        if (howl.state() === 'loaded') return
        setFailedSrc(src)
        if (src === notationSrc) setRejectedSrc(src)
      },
    })
    setSound(howl)

    return () => {
      howl.off()
      howl.unload()
      setSound(null)
      setIsPlaying(false)
    }
    // The settings are applied to the existing sound below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  useEffect(() => {
    sound?.loop(loop)
  }, [loop, sound])

  useEffect(() => {
    sound?.volume(pronunciationConfig.volume)
    sound?.rate(pronunciationConfig.rate)
  }, [pronunciationConfig.volume, pronunciationConfig.rate, sound])

  const play = useCallback(() => {
    sound?.play()
  }, [sound])

  const stop = useCallback(() => {
    sound?.stop()
  }, [sound])

  const hasFailed = src !== '' && failedSrc === src
  // Howler does not load a failed file again when it is played.
  const reload = useCallback(() => sound?.load(), [sound])

  return { play, stop, isPlaying, hasFailed, reload }
}

export function usePrefetchPronunciationSound(word: string | undefined, notation?: string) {
  const pronunciationConfig = useAtomValue(pronunciationConfigAtom)

  useEffect(() => {
    if (!word) return

    const soundUrl = generateWordSoundSrc(word, pronunciationConfig.type, notation)
    if (soundUrl === '') return

    const head = document.head
    const isPrefetch = (Array.from(head.querySelectorAll('link[href]')) as HTMLLinkElement[]).some((el) => el.href === soundUrl)

    if (!isPrefetch) {
      const audio = new Audio()
      audio.src = soundUrl
      audio.preload = 'auto'

      // gpt 说这这两行能尽可能规避下载插件被触发问题。 本地测试不加也可以，考虑到别的插件可能有问题，所以加上保险
      audio.crossOrigin = 'anonymous'
      audio.style.display = 'none'

      head.appendChild(audio)

      return () => {
        head.removeChild(audio)
      }
    }
  }, [notation, pronunciationConfig.type, word])
}
