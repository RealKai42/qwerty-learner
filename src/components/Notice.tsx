import { noticeAtom } from '@/store/noticeAtom'
import { useAtom } from 'jotai'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

const DURATION = 8000

/** Shows the messages of `showNotice`, over dialogs too. */
export default function Notice() {
  const { t } = useTranslation()
  const [notice, setNotice] = useAtom(noticeAtom)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), DURATION)
    return () => window.clearTimeout(timer)
  }, [notice, setNotice])

  if (!notice) return null
  // Beside the app, not in it: an open dialog takes the whole app away from clicks and screen readers.
  // The place is above the messages with "Undo".
  return createPortal(
    <div
      role="alert"
      className="pointer-events-none fixed inset-x-0 bottom-28 z-[60] flex justify-center px-4"
      // Not a click outside of the dialog, which would close it.
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="pointer-events-auto flex max-w-md items-center gap-2 rounded-lg bg-gray-800 py-2 pl-4 pr-2 text-sm text-white shadow-lg animate-in fade-in duration-150 dark:bg-gray-700">
        <span>{notice.text}</span>
        <button
          type="button"
          onClick={() => setNotice(null)}
          aria-label={t('common.close')}
          className="shrink-0 rounded-md p-1.5 text-gray-300 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <IconX className="h-4 w-4" />
        </button>
      </div>
    </div>,
    document.body,
  )
}
