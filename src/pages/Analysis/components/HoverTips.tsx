import { useSentenceText } from '../hooks/useSentenceText'
import { useWordInfo } from '../hooks/useWordInfo'
import type { WordSchedule } from '@/utils/review/schedule'
import type { FocusEvent, PointerEvent, ReactNode } from 'react'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

export type Tip = {
  title: string
  detail?: string
  /** Shows the translation of the word below its name, and how it is written before it. */
  word?: WordSchedule
  /** Shows the example sentence of the word in place of the title. */
  sentence?: { word: string; dict: string }
}

type ShowTip = (event: PointerEvent, tip: Tip) => void

/** A finger that has just come down may be about to scroll. Its tap counts when it leaves the glass again. */
export const isUnsureTouch = ({ pointerType, type }: PointerEvent) => pointerType === 'touch' && type !== 'pointerup'

/**
 * Whether the page has moved since `start`. The event of a scroll comes a moment later, sometimes only after a tap on what
 * has just come into view, and must not take away what this tap has shown.
 */
export const hasMoved = (element: Element, start: DOMRect) => {
  const { left, top } = element.getBoundingClientRect()
  return Math.abs(left - start.left) >= 1 || Math.abs(top - start.top) >= 1
}

/** What a tap has shown stays until the next touch, or until the page scrolls. */
export function useHideOnTouch(isShown: boolean, hide: () => void, onScroll: () => void) {
  useEffect(() => {
    if (!isShown) return
    window.addEventListener('pointerdown', hide, true)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('pointerdown', hide, true)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [isShown, hide, onScroll])
}

const getPlace = (element: HTMLElement) => {
  const { left, top, width } = element.getBoundingClientRect()
  return { x: left + width / 2, y: top }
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
  /** What the keyboard has gone to. Its tip stays with it, because the page often scrolls to it. */
  const focusedRef = useRef<HTMLElement>()
  /** What the pointer has shown the tip of, and where it was. */
  const pointedRef = useRef<{ element: Element; start: DOMRect }>()
  const hide = useCallback(() => {
    focusedRef.current = undefined
    setState(undefined)
  }, [])
  const onScroll = useCallback(() => {
    const focused = focusedRef.current
    const pointed = pointedRef.current
    if (!focused) return !pointed || hasMoved(pointed.element, pointed.start) ? hide() : undefined
    setState((state) => state && { ...state, ...getPlace(focused) })
  }, [hide])
  useHideOnTouch(state !== undefined, hide, onScroll)
  const show = useCallback<ShowTip>((event, tip) => {
    if (isUnsureTouch(event)) return
    // The parent would hide it again.
    event.stopPropagation()
    focusedRef.current = undefined
    const element = event.target as Element
    pointedRef.current = { element, start: element.getBoundingClientRect() }
    setState({ x: event.clientX, y: event.clientY, tip })
  }, [])

  const onPointerMove = (event: PointerEvent) => {
    if (isUnsureTouch(event)) return
    // A mouse that lies still, while the page scrolls below it.
    if (focusedRef.current && event.type === 'pointermove' && !event.movementX && !event.movementY) return
    const text = (event.target as Element).closest('[data-tip]')?.getAttribute('data-tip')
    if (!text) return hide()
    const [title, ...detail] = text.split('\n')
    show(event, { title, detail: detail.join('\n') })
  }

  const onFocus = ({ target }: FocusEvent<HTMLElement>) => {
    const text = target.getAttribute('data-tip')
    if (!text || !target.matches(':focus-visible')) return
    const [title, ...detail] = text.split('\n')
    focusedRef.current = target
    setState({ ...getPlace(target), tip: { title, detail: detail.join('\n') } })
  }

  return (
    <TipContext.Provider value={show}>
      <div
        className="contents"
        onPointerMove={onPointerMove}
        onPointerDown={onPointerMove}
        onPointerUp={onPointerMove}
        onPointerLeave={(event) => event.pointerType !== 'touch' && hide()}
        onScrollCapture={onScroll}
        onFocus={onFocus}
        // Only for the keyboard: a tap takes the focus away from the last button right after the tip of the next one has come.
        onBlur={({ target }) => target === focusedRef.current && hide()}
      >
        {children}
      </div>
      {state && createPortal(<TipBox {...state} />, document.body)}
    </TipContext.Provider>
  )
}

function TipBox({ x, y, tip: { title, detail, word, sentence } }: { x: number; y: number; tip: Tip }) {
  const info = useWordInfo(word)
  const text = useSentenceText(sentence)
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!ref.current) return
    const { offsetWidth: width, offsetHeight: height } = ref.current
    ref.current.style.left = `${Math.max(8, Math.min(window.innerWidth - width - 8, x - width / 2))}px`
    ref.current.style.top = `${y - height - 14 < 8 ? y + 20 : y - height - 14}px`
  }, [x, y, title, detail, info, text])

  return (
    <div
      ref={ref}
      role="tooltip"
      className="pointer-events-none fixed z-50 max-w-[20rem] rounded-md bg-tip px-2.5 py-1.5 text-[13px] leading-5 text-tip-foreground shadow-lg"
    >
      {(text || title) && (
        <p className="font-medium">
          {info?.written && (
            <span lang={info.lang} className="mr-2">
              {info.written}
            </span>
          )}
          {text?.en ?? title}
        </p>
      )}
      {info && <p className="line-clamp-2">{info.translation}</p>}
      {text && <p>{text.zh}</p>}
      {detail && <p className={`whitespace-pre-line ${title ? 'text-tip-foreground/75' : ''}`}>{detail}</p>}
    </div>
  )
}
