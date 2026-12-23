import standTypingHandPosition from '@/assets/standard_typing_hand_position.png'
import { ICON_BUTTON } from '@/components/ui/styles'
import { Dialog, Transition } from '@headlessui/react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

export default function HandPositionIllustration({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-25" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-200  transform overflow-hidden rounded-xl bg-white p-6 text-left align-middle shadow-xl transition-all dark:bg-gray-800">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={t('common.closeDialog')}
                  title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
                  className={`absolute right-4 top-4 ${ICON_BUTTON}`}
                >
                  <IconX className="h-5 w-5" />
                </button>
                <Dialog.Title as="h3" className="text-center text-[17px] font-semibold leading-6 text-gray-900 dark:text-gray-200">
                  {t('header.fingerPositionTitle')}
                </Dialog.Title>
                <div className="mt-8">
                  <img className="block " src={standTypingHandPosition} alt="" />
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
