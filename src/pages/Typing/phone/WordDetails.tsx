import { ExampleText, useExample } from '../components/WordPanel/components/Example'
import { fontSizeConfigAtom, isShowExampleAtom } from '@/store'
import type { Word } from '@/typings'
import { useAtomValue } from 'jotai'
import { memo, useLayoutEffect, useRef, useState } from 'react'

type WordDetailsProps = {
  word: Word
  isDictation: boolean
  isTransVisible: boolean
  /** The size that the user has set, for a usual size of 1. */
  scale: number
}

/** The meaning, and the example as long as there is room for all of it. */
function WordDetails({ word, isDictation, isTransVisible, scale }: WordDetailsProps) {
  const isShowExample = useAtomValue(isShowExampleAtom)
  const { translateFont } = useAtomValue(fontSizeConfigAtom)
  const { example } = useExample(word)
  const boxRef = useRef<HTMLDivElement>(null)
  const meaningRef = useRef<HTMLDivElement>(null)
  const exampleRef = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)

  const update = () => {
    const meaning = meaningRef.current
    if (meaning) setHasMore(meaning.scrollHeight - meaning.scrollTop - meaning.clientHeight > 4)
  }
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const fit = () => {
      const example = exampleRef.current
      if (example) {
        example.style.display = ''
        const hasRoom = (meaningRef.current?.scrollHeight ?? 0) + example.offsetHeight <= box.clientHeight
        example.style.display = hasRoom ? '' : 'none'
      }
      update()
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [word, example, isShowExample, translateFont, isDictation, isTransVisible])

  return (
    <div ref={boxRef} className="flex min-h-[3.5rem] flex-1 flex-col px-column low:min-h-[2rem] tight:min-h-0">
      <div
        ref={meaningRef}
        onScroll={update}
        style={{ fontSize: 17 * scale }}
        className={`min-h-0 overflow-y-auto overscroll-contain pb-2.5 pt-1 leading-snug text-gray-900 [text-wrap:balance] low:pb-1.5 tight:pb-0 tight:pt-0 dark:text-gray-100 ${
          hasMore ? '[mask-image:linear-gradient(#000_calc(100%-34px),transparent)]' : ''
        }`}
      >
        {isTransVisible ? word.trans.join('；') : '\u00a0'}
      </div>
      {isShowExample && example && (
        <div ref={exampleRef} data-testid="example" className="shrink-0" style={{ fontSize: 15 * scale }}>
          <ExampleText example={example} word={word.name} showTrans={isTransVisible} isWordHidden={isDictation} />
        </div>
      )}
    </div>
  )
}

export default memo(WordDetails)
