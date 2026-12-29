import { FOCUS_RING } from '@/components/ui/styles'
import { useFreePlace } from '@/hooks/useFreePlace'
import { isKeyboardSplitAtom } from '@/store/phoneAtom'
import { useAtom } from 'jotai'
import type { ReactNode } from 'react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

type KeyRowProps = {
  /** At the left: each one a `RowButton`. */
  actions: ReactNode
  /** At the right. */
  children: ReactNode
  /** How far the user is, on the edge of the keyboard. */
  progress: ReactNode
  /** A message that goes away again. It floats above, where it covers no button, so that nothing makes room for it. */
  toast?: ReactNode
}

/** The one line between the text and the keys, where the thumbs are. */
export default function KeyRow({ actions, children, progress, toast }: KeyRowProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const toastRef = useRef<HTMLDivElement>(null)
  const top = useFreePlace(toastRef, rowRef, !!toast)
  return (
    <div ref={rowRef} className="relative shrink-0">
      <div role="status" className="pointer-events-none fixed inset-x-0 z-20 flex justify-center px-gutter" style={{ top }}>
        <div ref={toastRef} className="flex min-w-0">
          {toast}
        </div>
      </div>
      <div className="flex h-12 items-center justify-between gap-2 px-gutter pb-0.5 low:h-11">
        <div className="flex shrink-0 gap-1.5">
          {actions}
          <SplitButton />
        </div>
        {children}
      </div>
      <div className="absolute inset-x-0 bottom-0">{progress}</div>
    </div>
  )
}

type RowButtonProps = {
  onClick?: () => void
  /** For a button that is either on or off. */
  isOn?: boolean
  /** The one to press next. */
  isMain?: boolean
  disabled?: boolean
  label?: string
  className?: string
  children: ReactNode
}

/** A small button beside other things. Its shape shows that it can be pressed. A finger has more height than there is to see. */
export function RowButton({ onClick, isOn, isMain, disabled, label, className = 'flex', children }: RowButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isOn}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`group h-11 items-center rounded-full disabled:opacity-40 ${FOCUS_RING} ${className}`}
    >
      <span
        className={`flex h-8 items-center gap-1 rounded-full px-3 text-[15px] font-medium whitespace-nowrap [@media(max-width:429px)]:px-2 [@media(max-width:429px)]:[&:lang(en)]:text-[13px] ${
          isMain
            ? 'bg-indigo-600 text-white group-active:bg-indigo-700 dark:bg-indigo-500 dark:group-active:bg-indigo-400'
            : isOn
              ? 'bg-indigo-100 text-indigo-700 group-active:bg-indigo-200 dark:bg-indigo-500/40 dark:text-indigo-100 dark:group-active:bg-indigo-500/60'
              : 'bg-gray-100 text-gray-700 group-active:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:group-active:bg-gray-700'
        }`}
      >
        {children}
      </span>
    </button>
  )
}

/** Held with both hands, a wide phone is too wide for the thumbs. On a table, the whole keyboard is better. */
function SplitButton() {
  const { t } = useTranslation()
  const [isSplit, setIsSplit] = useAtom(isKeyboardSplitAtom)
  return (
    <RowButton isOn={isSplit} onClick={() => setIsSplit(!isSplit)} className="hidden [@media(min-width:700px)]:flex">
      {t('phone.splitKeys')}
    </RowButton>
  )
}
