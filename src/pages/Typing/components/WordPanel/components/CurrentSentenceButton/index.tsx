import useChunkedSpeech from '@/pages/Center/hooks/useChunkedSpeech'
import { readingConfigAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { buildTargetSentenceSpeech } from '@/utils/markdown/parser'
import { useAtomValue } from 'jotai'
import { Volume2 } from 'lucide-react'
import { useMemo } from 'react'

/** 重读当前练习词所在的例句；和 PreviousSentence 的“上一句”区分。 */
export default function CurrentSentenceButton({ word }: { word: WordWithIndex }) {
  const readingConfig = useAtomValue(readingConfigAtom)
  const { speakChunks } = useChunkedSpeech()
  const sentence = useMemo(() => {
    const markdown = word.markdown
    if (!markdown) return null
    return buildTargetSentenceSpeech(markdown.unitSource, markdown.boldIndex, 'current')
  }, [word])

  if (!sentence) return null

  return (
    <button
      type="button"
      aria-label="重播本句"
      title="重播本句"
      onClick={() =>
        speakChunks([sentence], {
          voiceURI: readingConfig.voiceURI,
          rate: readingConfig.rate,
          volume: readingConfig.volume,
          lang: 'en-US',
        })
      }
      className="shrink-0 rounded p-1 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-500 dark:hover:bg-gray-700"
    >
      <Volume2 className="h-3.5 w-3.5" />
    </button>
  )
}
