import { noteStartClick } from '@/pages/Typing/startClick'
import { isDialogOpen } from '@/utils/hotkeys'
import { useEffect, useRef, useState } from 'react'

/** A second click so soon, in ms, is not for the buttons that are under the first one. */
const DOUBLE_CLICK = 400
/** A pointer that goes further than this, in px, does not click. */
const MAX_DRAG = 5

type ClickToStartProps = { isTyping: boolean; text: string; onStart: () => void }

/** Covers the word until the practice goes on, with any key or with a click. */
export default function ClickToStart({ isTyping, text, onStart }: ClickToStartProps) {
  // Where the click began. Missing when it only closes a menu or a panel.
  const pressRef = useRef<{ x: number; y: number }>()
  const [isJustClicked, setIsJustClicked] = useState(false)
  useEffect(() => {
    if (!isJustClicked) return
    const timer = window.setTimeout(() => setIsJustClicked(false), DOUBLE_CLICK)
    return () => window.clearTimeout(timer)
  }, [isJustClicked])

  if (isTyping) return isJustClicked ? <div className="absolute inset-0 z-10" /> : null
  return (
    <div
      className="absolute inset-0 z-10 flex cursor-pointer items-center bg-white/60 backdrop-blur-xs dark:bg-gray-900/60"
      onPointerDown={({ clientX, clientY }) => (pressRef.current = isDialogOpen() ? undefined : { x: clientX, y: clientY })}
      onClick={(event) => {
        const press = pressRef.current
        pressRef.current = undefined
        if (!press || Math.hypot(event.clientX - press.x, event.clientY - press.y) > MAX_DRAG) return
        noteStartClick(event)
        setIsJustClicked(true)
        onStart()
      }}
    >
      <p className="w-full text-center text-lg text-secondary-foreground select-none">
        <span className="shiny-text">{text}</span>
      </p>
    </div>
  )
}
