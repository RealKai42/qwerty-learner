import { useSwipeDown } from './useSwipeDown'
import { FOCUS_RING } from '@/components/ui/styles'
import { BACKDROP_TRANSITION } from '@/components/ui/transitions'
import { useCloseOnBack } from '@/hooks/useCloseOnBack'
import { Dialog, Transition } from '@headlessui/react'
import type { ReactNode } from 'react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

type SheetProps = {
  isOpen: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** What a phone shows over the page: from the bottom, where the thumbs are. On a wide page, it is a window in the middle. */
export default function Sheet({ isOpen, onClose, title, children }: SheetProps) {
  const { t } = useTranslation()
  useCloseOnBack(isOpen, onClose)
  const swipeRef = useSwipeDown(onClose)

  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black/40 dark:bg-black/60" />
        </Transition.Child>
        <div className="fixed inset-x-0 bottom-0 flex max-h-[85dvh] flex-col wide:inset-y-0 wide:max-h-none wide:justify-center wide:py-4">
          <Transition.Child
            as={Fragment}
            enter="transition ease-out duration-200"
            enterFrom="opacity-0 motion-safe:translate-y-8"
            enterTo="opacity-100"
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0 motion-safe:translate-y-8"
          >
            <Dialog.Panel
              ref={swipeRef}
              className="relative mx-auto flex min-h-0 w-full max-w-lg flex-col rounded-t-2xl bg-white text-gray-900 wide:rounded-b-2xl dark:bg-gray-900 dark:text-gray-100"
            >
              <span aria-hidden className="absolute left-1/2 top-1.5 h-1 w-9 -translate-x-1/2 rounded-full bg-gray-300 dark:bg-gray-600" />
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
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-gutter pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1">
                {children}
              </div>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition.Root>
  )
}
