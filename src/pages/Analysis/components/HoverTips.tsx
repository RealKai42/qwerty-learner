import { useSentenceText } from '../hooks/useSentenceText'
import { useWordTranslation } from '../hooks/useWordTranslation'
import type { WordSchedule } from '@/utils/review/schedule'
import type { FocusEvent, PointerEvent, ReactNode } from 'react'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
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

/** A finger that has just come down may be about to scroll. Its tap counts when it leaves the glass again. */
export const isUnsureTouch = ({ pointerType, type }: PointerEvent) => pointerType === 'touch' && type !== 'pointerup'

/** What a tap has shown stays until the next touch, or until the page scrolls. */
export function useHideOnTouch(isShown: boolean, hide: () => void) {
  useEffect(() => {
    if (!isShown) return
    window.addEventListener('pointerdown', hide, true)
    window.addEventListener('scroll', hide, true)
    return () => {
      window.removeEventListener('pointerdown', hide, true)
      window.removeEventListener('scroll', hide, true)
    }
  }, [isShown, hide])
}

const TipContext = createContext<ShowTip>(() => undefined)
export const useShowTip = () => useContext(TipContext)

/**
 * One tip for all charts below it. It shows the `data-tip` of the element under the pointer, where the first line is the title,
 * which can be empty. The keyboard shows it as well.
 * A chart with its own tips calls `useShowTip`.
 */
export default function HoverTips({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ x: number; y: number; tip: Tip }>()
  const hide = useCallback(() => setState(undefined), [])
  useHideOnTouch(state !== undefined, hide)
  const show = useCallback<ShowTip>((event, tip) => {
    if (isUnsureTouch(event)) return
    // The parent would hide it again.
    event.stopPropagation()
    setState({ x: event.clientX, y: event.clientY, tip })
  }, [])

  const onPointerMove = (event: PointerEvent) => {
    if (isUnsureTouch(event)) return
    const text = (event.target as Element).closest('[data-tip]')?.getAttribute('data-tip')
    if (!text) return hide()
    const [title, ...detail] = text.split('\n')
    show(event, { title, detail: detail.join('\n') })
  }

  const onFocus = ({ target }: FocusEvent<HTMLElement>) => {
    const text = target.getAttribute('data-tip')
    if (!text || !target.matches(':focus-visible')) return
    const [title, ...detail] = text.split('\n')
    const { left, top, width } = target.getBoundingClientRect()
    setState({ x: left + width / 2, y: top, tip: { title, detail: detail.join('\n') } })
  }

  return (
    <TipContext.Provider value={show}>
      <div
        className="contents"
        onPointerMove={onPointerMove}
        onPointerDown={onPointerMove}
        onPointerUp={onPointerMove}
        onPointerLeave={(event) => event.pointerType !== 'touch' && hide()}
        onScrollCapture={hide}
        onFocus={onFocus}
        // A tap on a button takes the focus from the page itself, right after its tip has come.
        onBlur={({ target }) => target.hasAttribute('data-tip') && hide()}
      >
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
      className="pointer-events-none fixed z-50 max-w-[20rem] rounded-md bg-tip px-2.5 py-1.5 text-[13px] leading-5 text-tip-foreground shadow-lg"
    >
      {(text || title) && <p className="font-medium">{text?.en ?? title}</p>}
      {translation && <p className="line-clamp-2">{translation}</p>}
      {text && <p>{text.zh}</p>}
      {detail && <p className={`whitespace-pre-line ${title ? 'text-tip-foreground/75' : ''}`}>{detail}</p>}
    </div>
  )
}
