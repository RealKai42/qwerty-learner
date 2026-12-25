import { ICON_BUTTON } from '@/components/ui/styles'
import { BACKDROP_TRANSITION, DIALOG_TRANSITION } from '@/components/ui/transitions'
import { Dialog, Transition } from '@headlessui/react'
import type React from 'react'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import IconX from '~icons/tabler/x'

type InfoPanelProps = {
  openState: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
}

/** A small window with a title, some words to the reader and at most one picture. It looks like the settings window. */
const InfoPanel: React.FC<InfoPanelProps> = ({ openState, title, onClose, children }) => {
  const { t } = useTranslation()
  return (
    <Transition.Root show={openState} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={() => onClose()}>
        <Transition.Child as={Fragment} {...BACKDROP_TRANSITION}>
          <div className="fixed inset-0 bg-black/25 dark:bg-black/50" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child as={Fragment} {...DIALOG_TRANSITION}>
              <Dialog.Panel className="relative w-full max-w-md rounded-xl bg-white px-6 pb-6 pt-5 text-left shadow-2xl dark:bg-gray-800">
                <button
                  type="button"
                  onClick={() => onClose()}
                  aria-label={t('common.closeDialog')}
                  title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
                  className={`absolute right-3 top-3 ${ICON_BUTTON}`}
                >
                  <IconX className="h-5 w-5" />
                </button>
                <Dialog.Title as="h3" className="pr-8 text-[17px] font-semibold leading-6 text-gray-900 dark:text-gray-100">
                  {title}
                </Dialog.Title>
                <div className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">{children}</div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  )
}

/** What the makers want to say to the reader, in a few paragraphs. */
export function InfoPanelLetter({ paragraphs }: { paragraphs: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
  )
}

/** A code to scan, on white in both themes so that a phone can read it, with one line on how to scan it. */
export function InfoPanelCode({ src, hint, className = 'w-44' }: { src: string; hint: string; className?: string }) {
  return (
    <div className="mt-4 flex flex-col items-center gap-2.5">
      {/* The hint under it says what it is; without the picture a name here would only repeat it. */}
      <img src={src} alt="" className={`${className} rounded-lg bg-white p-2 ring-1 ring-gray-200 dark:ring-0`} />
      <p className="text-center text-xs leading-5 text-gray-500 dark:text-gray-400">{hint}</p>
    </div>
  )
}

export default InfoPanel
