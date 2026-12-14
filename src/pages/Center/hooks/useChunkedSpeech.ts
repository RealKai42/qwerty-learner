import { useCallback, useEffect, useRef, useState } from 'react'

export type ChunkedSpeechOptions = {
  lang?: string
  rate?: number
  /** 指定语音 URI；为空时按 lang 选择 */
  voiceURI?: string
  /** 音量 0 - 1（部分浏览器引擎会忽略） */
  volume?: number
  /** 块与块之间的停顿（毫秒），仅在未提供 canContinue 时生效 */
  gapMs?: number
  /**
   * 读完一块后调用；返回 true 才继续下一块。
   * 用于「跟随输入」：等用户把当前块打完再读下一块。
   */
  canContinue?: (completedIndex: number) => boolean
  /** 等待 canContinue 的轮询间隔（毫秒） */
  pollMs?: number
  /** 最后一块读完（或朗读出错）时回调；用于「等句读完再继续」 */
  onEnd?: () => void
}

export type UseChunkedSpeechResult = {
  /** 依次朗读一组文本块（会自动取消上一次朗读） */
  speakChunks: (chunks: string[], options?: ChunkedSpeechOptions) => void
  cancel: () => void
  isSpeaking: boolean
  /** 当前正在朗读第几块 */
  speakingIndex: number | null
  isSupported: boolean
}

function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && !!window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined'
}

function pickVoice(lang: string, voiceURI?: string): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? []
  if (voiceURI) {
    const exact = voices.find((voice) => voice.voiceURI === voiceURI)
    if (exact) return exact
  }
  const normalized = lang.toLowerCase().replace('_', '-')
  return (
    voices.find((voice) => voice.lang.toLowerCase().replace('_', '-') === normalized) ??
    voices.find((voice) => voice.lang.toLowerCase().replace('_', '-').startsWith(normalized.slice(0, 2)))
  )
}

/**
 * 按「块」朗读：逐块 speak，块间留一点停顿，方便跟读。
 * 不依赖任何外部服务，使用浏览器内置的 SpeechSynthesis。
 */
export default function useChunkedSpeech(): UseChunkedSpeechResult {
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null)
  const sessionRef = useRef(0)
  const gapTimerRef = useRef<number>()

  const cancel = useCallback(() => {
    sessionRef.current += 1
    if (gapTimerRef.current !== undefined) {
      window.clearTimeout(gapTimerRef.current)
      gapTimerRef.current = undefined
    }
    window.speechSynthesis?.cancel()
    setIsSpeaking(false)
    setSpeakingIndex(null)
  }, [])

  useEffect(() => {
    return () => cancel()
  }, [cancel])

  const speakChunks = useCallback(
    (chunks: string[], options: ChunkedSpeechOptions = {}) => {
      const synth = window.speechSynthesis
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined' || chunks.length === 0) return

      cancel()
      const session = sessionRef.current
      const lang = options.lang ?? 'en-US'
      const rate = options.rate ?? 0.95
      const volume = options.volume
      const gapMs = options.gapMs ?? 260
      const voice = pickVoice(lang, options.voiceURI)

      setIsSpeaking(true)

      let index = 0
      const speakNext = () => {
        if (session !== sessionRef.current) return
        if (index >= chunks.length) {
          setIsSpeaking(false)
          setSpeakingIndex(null)
          return
        }

        const current = index
        setSpeakingIndex(current)

        const utterance = new SpeechSynthesisUtterance(chunks[current])
        utterance.lang = lang
        utterance.rate = rate
        if (voice) utterance.voice = voice
        if (volume !== undefined) utterance.volume = Math.min(1, Math.max(0, volume))

        utterance.onend = () => {
          if (session !== sessionRef.current) return
          index += 1

          if (index >= chunks.length) {
            setIsSpeaking(false)
            setSpeakingIndex(null)
            options.onEnd?.()
            return
          }

          const canContinue = options.canContinue
          if (canContinue) {
            const waitForInput = () => {
              if (session !== sessionRef.current) return
              if (canContinue(index - 1)) {
                speakNext()
                return
              }
              gapTimerRef.current = window.setTimeout(waitForInput, options.pollMs ?? 80)
            }
            waitForInput()
            return
          }

          gapTimerRef.current = window.setTimeout(speakNext, gapMs)
        }
        utterance.onerror = () => {
          if (session !== sessionRef.current) return
          setIsSpeaking(false)
          setSpeakingIndex(null)
          options.onEnd?.()
        }

        synth.speak(utterance)
      }

      speakNext()
    },
    [cancel],
  )

  return { speakChunks, cancel, isSpeaking, speakingIndex, isSupported: isSpeechSupported() }
}
