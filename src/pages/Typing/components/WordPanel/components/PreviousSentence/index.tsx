import useChunkedSpeech from '@/pages/Center/hooks/useChunkedSpeech'
import { readingConfigAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { parseUnitTranslation, buildTargetSentenceSpeech } from '@/utils/markdown/parser'
import { useAtomValue } from 'jotai'
import { Volume2 } from 'lucide-react'
import { useMemo } from 'react'

function highlightTarget(sentence: string, target: string) {
  const index = target ? sentence.toLowerCase().indexOf(target.toLowerCase()) : -1
  if (index < 0) return sentence
  return (
    <>
      {sentence.slice(0, index)}
      <strong className="font-semibold text-indigo-500">{sentence.slice(index, index + target.length)}</strong>
      {sentence.slice(index + target.length)}
    </>
  )
}

/** 字牌上方的“上一句”：最近完成的词所在句 + 译文，可重播。 */
export default function PreviousSentence({ word }: { word?: WordWithIndex }) {
  const readingConfig = useAtomValue(readingConfigAtom)
  const { speakChunks } = useChunkedSpeech()
  const data = useMemo(() => {
    const markdown = word?.markdown
    if (!markdown) return null
    const sentence = buildTargetSentenceSpeech(markdown.unitSource, markdown.boldIndex, 'current')
    if (!sentence) return null
    const { translation } = parseUnitTranslation(markdown.unitSource)
    return { sentence, translation, target: word.name }
  }, [word])

  if (!data) return null

  return (
    <div className="relative z-10 mb-6 w-full max-w-[620px] border-l-2 border-gray-200 pl-4 dark:border-gray-700">
      <div className="flex items-baseline gap-2.5">
        <span className="shrink-0 text-[11px] tracking-wider text-gray-400">上一句</span>
        <p className="min-w-0 text-[15px] leading-6 text-gray-600 dark:text-gray-300">{highlightTarget(data.sentence, data.target)}</p>
        <button
          type="button"
          aria-label="重播上一句"
          title="重播上一句"
          onClick={() =>
            speakChunks([data.sentence], {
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
      </div>
      {data.translation && <p className="mt-1 text-xs text-gray-400">{data.translation}</p>}
    </div>
  )
}
