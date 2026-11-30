import WordComponent from '../Word'
import MarkdownRenderer from '@/components/MarkdownRenderer'
import { useDictLookup } from '@/hooks/useDictLookup'
import { TypingContext } from '@/pages/Typing/store'
import type { WordWithIndex } from '@/typings'
import { useContext } from 'react'

type MarkdownUnitProps = {
  /** 当前正在练习的加粗词，附带单元上下文 */
  word: WordWithIndex
  onFinish: () => void
  wordComponentKey: number
}

/**
 * 把当前单元渲染出来，只把「当前这个加粗词」换成打字组件。
 * 同单元里已完成的加粗词变绿，被跳过的划掉，未开始的保持加粗文本。
 */
export default function MarkdownUnit({ word, onFinish, wordComponentKey }: MarkdownUnitProps) {
  const { state } = useContext(TypingContext) ?? {}
  const dictLookup = useDictLookup()
  const markdown = word.markdown
  const activeIndex = markdown?.boldIndex ?? 0
  const unitWords = markdown?.unitWords ?? []
  const unitStartWordIndex = word.index - activeIndex

  const isTypedBefore = (tokenIndex: number) => {
    const log = state?.chapterData.userInputLogs[unitStartWordIndex + tokenIndex]
    return (log?.correctCount ?? 0) > 0
  }

  return (
    <div className="flex w-full justify-center">
      <div className="customized-scrollbar max-h-[54vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-indigo-100 bg-white/80 px-6 py-5 text-left shadow-sm dark:border-gray-700 dark:bg-gray-800/70">
        <MarkdownRenderer
          source={markdown?.unitSource ?? ''}
          renderKey={`${markdown?.unitIndex ?? 0}-${activeIndex}`}
          renderToken={(index) => {
            if (index === activeIndex) {
              return (
                <span
                  key={`active-${index}`}
                  className="inline-flex items-baseline rounded bg-indigo-100 px-1 align-baseline dark:bg-indigo-900/60"
                >
                  <WordComponent key={`${wordComponentKey}-${index}`} word={word} onFinish={onFinish} variant="inline" />
                </span>
              )
            }

            const isDone = index < activeIndex

            const token = unitWords[index] ?? ''

            return (
              <strong
                key={`token-${index}`}
                title={`查词：${token}`}
                onMouseDown={dictLookup.onMouseDown}
                onClick={(e) => dictLookup.handleClick(token, e)}
                className={
                  (isDone
                    ? isTypedBefore(index)
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-gray-400 line-through dark:text-gray-500'
                    : 'text-gray-700 dark:text-gray-200') + ' cursor-pointer hover:text-indigo-500'
                }
              >
                {token}
              </strong>
            )
          }}
        />
      </div>
    </div>
  )
}
