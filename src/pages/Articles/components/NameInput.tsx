import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const MAX_LENGTH = 60

/** Takes the place of the name in the list. Esc leaves the name as it was. */
export default function NameInput({ name, onEnd }: { name: string; onEnd: (name?: string) => void }) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  /** The input also loses the focus when it goes away. */
  const isOverRef = useRef(false)
  const end = (isKept: boolean) => {
    if (isOverRef.current) return
    isOverRef.current = true
    onEnd(isKept ? inputRef.current?.value.trim() : undefined)
  }
  useEffect(() => {
    // The menu that leads here gives its focus away first.
    const frame = window.requestAnimationFrame(() => inputRef.current?.select())
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return (
    <input
      ref={inputRef}
      aria-label={t('article.name')}
      defaultValue={name}
      maxLength={MAX_LENGTH}
      className="w-full rounded-md border border-gray-300 bg-transparent px-2.5 py-2 text-[15px] text-gray-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400 dark:border-gray-600 dark:text-gray-100"
      onBlur={() => end(true)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || (e.key !== 'Enter' && e.key !== 'Escape')) return
        e.preventDefault()
        e.stopPropagation()
        end(e.key === 'Enter')
      }}
    />
  )
}
