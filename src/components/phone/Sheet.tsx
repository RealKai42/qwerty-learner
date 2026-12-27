import SheetFrame from './SheetFrame'
import { FOCUS_RING } from '@/components/ui/styles'
import { Dialog } from '@headlessui/react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

type SheetProps = {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** A sheet with a title over what it holds, which scrolls. */
export default function Sheet({ isOpen, onClose, title, children }: SheetProps) {
  return (
    <SheetFrame isOpen={isOpen} onClose={onClose}>
      <SheetHeader title={title} onClose={onClose} />
      <SheetBody>{children}</SheetBody>
    </SheetFrame>
  )
}

type SheetBodyProps = {
  children: ReactNode
  /** Always in view below the rest: what the sheet is for. */
  footer?: ReactNode
}

export function SheetBody({ children, footer }: SheetBodyProps) {
  return (
    <>
      <div
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-gutter pt-1 ${
          footer ? 'pb-4' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {children}
      </div>
      {footer && (
        <div className="flex shrink-0 gap-2.5 border-t border-gray-200 px-gutter pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-gray-700">
          {footer}
        </div>
      )}
    </>
  )
}

type SheetHeaderProps = { title: string; titleClassName?: string; onClose: () => void }

export function SheetHeader({ title, titleClassName = 'py-2.5 text-[17px] font-semibold leading-6', onClose }: SheetHeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="flex shrink-0 items-start pt-3 pr-[calc(var(--gutter)-12px)] pl-gutter">
      <Dialog.Title className={`min-w-0 flex-1 wrap-break-word ${titleClassName}`}>{title}</Dialog.Title>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('common.close')}
        className={`flex h-11 w-11 items-center justify-center rounded-lg text-gray-500 active:bg-gray-100 dark:text-gray-400 dark:active:bg-gray-800 ${FOCUS_RING}`}
      >
        <IconX className="h-5 w-5" />
      </button>
    </header>
  )
}
