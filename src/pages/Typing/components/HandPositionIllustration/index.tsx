import standardTypingHandPosition from '@/assets/standard_typing_hand_position.png'
import { ICON_BUTTON } from '@/components/ui/styles'
import { BACKDROP_TRANSITION, DIALOG_TRANSITION } from '@/components/ui/transitions'
import { Dialog, Transition } from '@headlessui/react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

export default function HandPositionIllustration({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child as={Fragment} {...DIALOG_TRANSITION}>
              <Dialog.Panel className="relative w-full max-w-[44rem] rounded-xl bg-white p-6 text-left align-middle shadow-2xl dark:bg-gray-800">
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
                {/* The hands in the picture fade into white, so it keeps a white ground in the dark. */}
                <div className="mt-6 dark:rounded-lg dark:bg-white dark:p-4">
                  <img
                    className="block h-auto w-full"
                    src={standardTypingHandPosition}
                    width={1160}
                    height={466}
                    alt={t('header.finger.picture')}
                  />
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
