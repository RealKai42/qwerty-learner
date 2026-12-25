import { SUBMIT_HOTKEY, readTextDraft, saveTextDraft } from '../articleState'
import { PRIMARY_BUTTON } from '@/components/ui/styles'
import { CTRL } from '@/utils'
import { formatHotkey } from '@/utils/hotkeys'
import type { RefObject } from 'react'
import { useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The box grows with the text, up to this part of the window. */
const MAX_HEIGHT = 0.4

type PasteBoxProps = {
  areaRef: RefObject<HTMLTextAreaElement>
  /** Resolves to false when the text has nothing to type. */
  onStart: (text: string) => Promise<boolean>
  /** Enter in the empty box. */
  onEmptyEnter: () => void
}

/** Takes the text of the user. What is pasted into the empty box starts at once. */
export default function PasteBox({ areaRef, onStart, onEmptyEnter }: PasteBoxProps) {
  const { t } = useTranslation()
  const [text, setText] = useState(readTextDraft)
  const [hasNothing, setHasNothing] = useState(false)
  const isEmpty = !text.trim()

  const change = (text: string) => {
    setText(text)
    setHasNothing(false)
    saveTextDraft(text)
  }

  const start = async (text: string) => {
    if (await onStart(text)) return
    setText(text)
    setHasNothing(true)
    areaRef.current?.focus()
  }

  // Without `autoFocus`: Firefox and Safari would scroll to the box after the list is back in its place.
  useLayoutEffect(() => areaRef.current?.focus({ preventScroll: true }), [areaRef])

  // The list below moves only as far as the text needs.
  useLayoutEffect(() => {
    const area = areaRef.current
    if (!area) return
    area.style.height = 'auto'
    area.style.height = `${Math.min(area.scrollHeight + 2, window.innerHeight * MAX_HEIGHT)}px`
  }, [areaRef, text])

  return (
    <div>
      <div className="relative">
        <textarea
          ref={areaRef}
          rows={1}
          lang="en"
          translate="no"
          spellCheck={false}
          aria-label={t('article.box.label')}
          placeholder={t('article.box.placeholder', { key: formatHotkey(CTRL === 'Control' ? 'meta+v' : 'ctrl+v') })}
          value={text}
          onChange={(e) => change(e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text/plain')
            if (!isEmpty || !pasted.trim()) return
            e.preventDefault()
            start(pasted)
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            if (isEmpty) {
              e.preventDefault()
              if (!e.repeat) onEmptyEnter()
            } else if (e.ctrlKey || e.metaKey) {
              e.preventDefault()
              start(text)
            }
          }}
          className={`block min-h-[3.5rem] w-full resize-none rounded-lg border border-gray-300 bg-transparent px-4 py-[0.9rem] font-mono text-base leading-6 text-gray-900 placeholder:font-sans placeholder:text-gray-500 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400 dark:border-gray-600 dark:text-gray-100 dark:placeholder:text-gray-400 ${
            isEmpty ? '' : 'pr-48'
          }`}
        />
        {!isEmpty && (
          <button type="button" className={`absolute bottom-2 right-2 !h-10 gap-2 ${PRIMARY_BUTTON}`} onClick={() => start(text)}>
            {t('article.box.start')}
            <kbd className="font-sans text-xs font-normal opacity-75">{formatHotkey(SUBMIT_HOTKEY)}</kbd>
          </button>
        )}
      </div>
      {hasNothing && (
        <p role="alert" className="mt-2.5 text-[15px] text-red-600 dark:text-red-400">
          {t('article.box.nothing')}
        </p>
      )}
    </div>
  )
}
