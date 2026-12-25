import { useSentenceText } from '../hooks/useSentenceText'
import { useWordTranslation } from '../hooks/useWordTranslation'
import type { WordSchedule } from '@/utils/review/schedule'
import type { PointerEvent, ReactNode } from 'react'
import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type Tip = {
  title: string
  detail?: string
  /** Shows the translation of the word below its name. */
  word?: WordSchedule
  /** Shows the example sentence of the word in place of the title. */
  sentence?: { word: string; dict: string }
}

type ShowTip = (event: PointerEvent, tip: Tip) => void

const TipContext = createContext<ShowTip>(() => undefined)
export const useShowTip = () => useContext(TipContext)

/**
 * One tip for all charts below it. It shows the `data-tip` of the element under the pointer, where the first line is the title.
 * A chart with its own tips calls `useShowTip`.
 */
export default function HoverTips({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ x: number; y: number; tip: Tip }>()
  const hide = useCallback(() => setState(undefined), [])
  const show = useCallback<ShowTip>((event, tip) => {
    // The parent would hide it again.
    event.stopPropagation()
    setState({ x: event.clientX, y: event.clientY, tip })
  }, [])

  const onPointerMove = (event: PointerEvent) => {
    const text = (event.target as Element).closest('[data-tip]')?.getAttribute('data-tip')
    if (!text) return hide()
    const [title, ...detail] = text.split('\n')
    show(event, { title, detail: detail.join('\n') })
  }

  return (
    <TipContext.Provider value={show}>
      <div className="contents" onPointerMove={onPointerMove} onPointerDown={onPointerMove} onPointerLeave={hide} onScrollCapture={hide}>
        {children}
      </div>
      {state && createPortal(<TipBox {...state} />, document.body)}
    </TipContext.Provider>
  )
}

function TipBox({ x, y, tip: { title, detail, word, sentence } }: { x: number; y: number; tip: Tip }) {
  const translation = useWordTranslation(word)
  const text = useSentenceText(sentence)
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!ref.current) return
    const { offsetWidth: width, offsetHeight: height } = ref.current
    ref.current.style.left = `${Math.max(8, Math.min(window.innerWidth - width - 8, x - width / 2))}px`
    ref.current.style.top = `${y - height - 14 < 8 ? y + 20 : y - height - 14}px`
  }, [x, y, title, detail, translation, text])

  return (
    <div
      ref={ref}
      role="tooltip"
      className="pointer-events-none fixed z-50 max-w-[20rem] rounded-md bg-gray-800 px-2.5 py-1.5 text-[13px] leading-5 text-white shadow-md dark:bg-gray-700"
    >
      <p className="font-medium">{text?.en ?? title}</p>
      {translation && <p className="line-clamp-2">{translation}</p>}
      {text && <p>{text.zh}</p>}
      {detail && <p className="whitespace-pre-line text-gray-300">{detail}</p>}
    </div>
  )
}
