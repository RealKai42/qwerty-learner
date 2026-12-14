import type { WordWithIndex } from '@/typings'
import { buildTargetSentenceSpeech } from '@/utils/markdown/parser'
import { useMemo } from 'react'

/** 字墙：把后续队列中的 word@sentence; 连续铺在字牌下方，无翻译、无卡片。 */
export default function WordWall({ words, index, width }: { words: WordWithIndex[]; index: number; width?: number }) {
  const text = useMemo(() => {
    const parts: string[] = []
    for (let i = index + 2; i < words.length; i += 1) {
      const word = words[i]
      if (!word.markdown) continue
      const sentence = buildTargetSentenceSpeech(word.markdown.unitSource, word.markdown.boldIndex, 'current')
      if (sentence) parts.push(`${word.name}@${sentence};`)
    }
    return parts.join('')
  }, [index, words])

  if (!text) return null

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-6 left-1/2 z-0 max-h-16 -translate-x-1/2 overflow-hidden rounded-xl px-4 py-1 text-[12px] leading-[1.2] text-gray-500/30 dark:text-gray-300/20"
      style={{ width: width ? `${width}px` : '66.666%' }}
    >
      {text}
    </div>
  )
}
