import { TOAST_BUTTON, Toast } from '@/components/ui/toast'
import { useFreePlace } from '@/hooks/useFreePlace'
import { noticeAtom } from '@/store/noticeAtom'
import { useAtom } from 'jotai'
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

const DURATION = 8000
/** In px, over the lower edge of the window: above the messages with "Undo". */
const DISTANCE = 112

/** Shows the messages of `showNotice`, over dialogs too. */
export default function Notice() {
  const { t } = useTranslation()
  const [notice, setNotice] = useAtom(noticeAtom)
  const toastRef = useRef<HTMLDivElement>(null)
  const top = useFreePlace(toastRef, DISTANCE, notice)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), DURATION)
    return () => window.clearTimeout(timer)
  }, [notice, setNotice])

  if (!notice) return null
  // Beside the app, not in it: an open dialog takes the whole app away from clicks and screen readers.
  return createPortal(
    <div
      role="alert"
      className="pointer-events-none fixed inset-x-0 top-0 z-60 flex justify-center px-4"
      style={{ top }}
      // Not a click outside of the dialog, which would close it.
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div ref={toastRef} className="flex min-w-0">
        <Toast className="gap-2">
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={t('common.close')}
            className={`${TOAST_BUTTON} w-8 text-white/70 hover:text-white phone:-my-2 phone:h-11 phone:w-11`}
          >
            <IconX className="h-4 w-4" />
          </button>
        </Toast>
      </div>
    </div>,
    document.body,
  )
}
