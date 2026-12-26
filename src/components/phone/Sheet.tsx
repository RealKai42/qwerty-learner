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
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-gutter pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1">
        {children}
      </div>
    </SheetFrame>
  )
}

export function SheetHeader({ title, onClose }: { title: string; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <header className="flex shrink-0 items-start pl-gutter pr-[calc(var(--gutter)-12px)] pt-3">
      <Dialog.Title className="min-w-0 flex-1 break-words py-2.5 text-[17px] font-semibold leading-6">{title}</Dialog.Title>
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
