import AutoSavePanel from './AutoSavePanel'
import { ICON_BUTTON } from '@/components/ui/styles'
import { BACKDROP_TRANSITION, DIALOG_TRANSITION } from '@/components/ui/transitions'
import { isFolderSupported } from '@/utils/backup-folder'
import { Dialog, Transition } from '@headlessui/react'
import { atom, useAtom } from 'jotai'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

/** Set this to open the dialog from anywhere: to set the saving up, or to get records back. */
export const autoSaveDialogAtom = atom<false | 'save' | 'restore'>(false)

/** How to keep the records outside of the browser, and how to get them back. */
export default function AutoSaveDialog() {
  const { t } = useTranslation()
  const [mode, setMode] = useAtom(autoSaveDialogAtom)
  const close = () => setMode(false)
  // The text stays while the dialog fades out.
  const [shownMode, setShownMode] = useState<'save' | 'restore'>('save')
  if (mode && mode !== shownMode) setShownMode(mode)
  const isRestore = shownMode === 'restore'

  return (
    <Transition appear show={!!mode} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={close}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child as={Fragment} {...DIALOG_TRANSITION}>
              <Dialog.Panel className="relative w-[36rem] max-w-full rounded-xl bg-white px-7 pb-5 pt-6 text-left shadow-2xl dark:bg-gray-800">
                <button
                  type="button"
                  onClick={close}
                  aria-label={t('common.closeDialog')}
                  className={`absolute right-3 top-3 ${ICON_BUTTON}`}
                >
                  <IconX className="h-5 w-5" />
                </button>
                <Dialog.Title className="text-[17px] font-semibold text-gray-900 dark:text-gray-100">
                  {t(isRestore ? 'autoSave.restoreTitle' : 'autoSave.title')}
                </Dialog.Title>
                <Dialog.Description className="mt-1 pr-6 text-[13px] leading-relaxed text-gray-500 dark:text-gray-400">
                  {t(!isRestore ? 'autoSave.intro' : isFolderSupported() ? 'autoSave.restoreIntro' : 'autoSave.restoreIntroFile')}
                </Dialog.Description>
                <div className="mt-3 divide-y divide-gray-200 dark:divide-gray-700">
                  <AutoSavePanel hasRestore={isRestore} />
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
