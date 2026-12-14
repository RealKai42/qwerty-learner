import { useEffect, useState } from 'react'

/**
 * 列出浏览器提供的全部语音。
 * Chrome / Edge 的 getVoices() 是异步填充的，必须监听 voiceschanged。
 */
export default function useSpeechVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])

  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth) return

    const update = () => setVoices(synth.getVoices())
    update()
    synth.addEventListener?.('voiceschanged', update)

    return () => synth.removeEventListener?.('voiceschanged', update)
  }, [])

  return voices
}
