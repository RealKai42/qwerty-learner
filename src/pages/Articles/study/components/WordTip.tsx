import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const GAP = 8
/** The page can move a little under the finger, or when the buttons below it change. */
const MAX_SCROLL = 60

export type Tip = {
  /** The word that it belongs to. */
  element: Element
  name: string
  text: string
  /** With them, the word can be heard. */
  sound?: { usphone: string; ukphone: string }
  action?: ReactNode
}

type WordTipProps = { tip: Tip; onClose: () => void }

/** A word with a hyphen can be on two lines. The first of them has the start. */
const getStart = (element: Element) => element.getClientRects()[0] ?? element.getBoundingClientRect()

/** The meaning of a word, right at the word. Esc, a click elsewhere and scrolling away close it. */
export default function WordTip({ tip, onClose }: WordTipProps) {
  const { t } = useTranslation()
  const { element, name, text, sound, action } = tip
  const ref = useRef<HTMLDivElement>(null)
  const [place, setPlace] = useState<{ left: number; top: number }>()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const hasAction = !!action
  const isPressable = !!sound || hasAction

  const putAtWord = () => {
    const box = ref.current?.getBoundingClientRect()
    if (!box) return
    const word = getStart(element)
    const above = word.top - box.height - GAP
    const left = Math.min(Math.max(GAP, word.left + word.width / 2 - box.width / 2), window.innerWidth - box.width - GAP)
    setPlace({ left, top: above > GAP ? above : word.bottom + GAP })
  }
  const putAtWordRef = useRef(putAtWord)
  putAtWordRef.current = putAtWord
  useLayoutEffect(() => putAtWordRef.current(), [element, name, text, isPressable, hasAction])

  useEffect(() => {
    const { top } = getStart(element)
    const onScroll = () => {
      if (!element.isConnected || Math.abs(getStart(element).top - top) > MAX_SCROLL) onCloseRef.current()
      else putAtWordRef.current()
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [element])

  useEffect(() => {
    const close = (event: Event) => {
      if (!(event.target instanceof Node && ref.current?.contains(event.target))) onCloseRef.current()
    }
    // Before the page takes the key as the way back.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      onCloseRef.current()
    }
    window.addEventListener('pointerdown', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('pointerdown', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [])

  return (
    <div
      ref={ref}
      role="status"
      data-testid="word-tip"
      // Its width must not depend on the place that it had before, near the edge of a phone.
      className={`fixed z-50 w-max max-w-[min(340px,calc(100vw-16px))] rounded-lg bg-tip px-3 py-2 text-[13px] leading-5 text-tip-foreground shadow-lg ${isPressable ? '' : 'pointer-events-none'}`}
      style={place ?? { visibility: 'hidden', left: 0, top: 0 }}
    >
      <span className="flex items-center gap-1.5">
        <span lang="en" translate="no" className="font-mono text-sm font-semibold wrap-anywhere">
          {name}
        </span>
        {sound && (
          <WordPronunciationIcon
            key={name}
            word={{ name, trans: [], ...sound }}
            lang="en"
            label={t('common.playPronunciation')}
            className="-my-1 h-7 w-7 shrink-0 text-tip-foreground phone:h-10 phone:w-10"
            iconClassName="mx-auto h-4 w-4"
          />
        )}
      </span>
      <span className="line-clamp-4 opacity-90">{text}</span>
      {action && <div className="mt-1.5 flex items-center gap-2.5">{action}</div>}
    </div>
  )
}

export function TipButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className="rounded-md bg-white/15 px-2.5 py-1 hover:bg-white/25 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-tip-brand phone:py-2 phone:text-sm"
      onClick={onClick}
    >
      {children}
    </button>
  )
}
