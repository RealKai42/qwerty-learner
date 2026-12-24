import { TypingDispatchContext, TypingStateActionType } from '../../store'
import AdvancedSetting from './AdvancedSetting'
import DataSetting from './DataSetting'
import HotkeySetting from './HotkeySetting'
import SoundSetting from './SoundSetting'
import { ICON_BUTTON, TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import ViewSetting from '@/pages/Typing/components/Setting/ViewSetting'
import { blurUnlessTabbed } from '@/utils/hotkeys'
import { Dialog, Tab, Transition } from '@headlessui/react'
import classNames from 'classnames'
import { Fragment, useContext, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconAdjustmentsHorizontal from '~icons/tabler/adjustments-horizontal'
import IconDatabase from '~icons/tabler/database'
import IconKeyboard from '~icons/tabler/keyboard'
import IconPalette from '~icons/tabler/palette'
import IconSettings from '~icons/tabler/settings'
import IconVolume from '~icons/tabler/volume'
import IconX from '~icons/tabler/x'

const tabs = [
  { id: 'sound', icon: IconVolume, panel: SoundSetting },
  { id: 'advanced', icon: IconAdjustmentsHorizontal, panel: AdvancedSetting },
  { id: 'view', icon: IconPalette, panel: ViewSetting },
  { id: 'hotkeys', icon: IconKeyboard, panel: HotkeySetting },
  { id: 'data', icon: IconDatabase, panel: DataSetting },
] as const

export default function Setting() {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const isClosingRef = useRef(false)
  const dispatch = useContext(TypingDispatchContext)

  function closeModal() {
    isClosingRef.current = true
    // The focus can also go elsewhere: Safari does not focus a button on click.
    window.setTimeout(() => (isClosingRef.current = false), 500)
    setIsOpen(false)
  }

  function openModal() {
    setIsOpen(true)
    if (dispatch) {
      dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openModal}
        onFocus={(e) => {
          // The closed dialog gives its focus back. On the button it would take the next Space from the word.
          if (isClosingRef.current) blurUnlessTabbed(e.currentTarget)
          isClosingRef.current = false
        }}
        className={`${TOOL_BUTTON} ${TOOL_OFF}`}
        title={t('settings.open')}
      >
        <IconSettings className={TOOL_ICON} />
      </button>

      <Transition appear show={isOpen} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={closeModal}>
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
                <Dialog.Panel className="flex h-[36rem] max-h-[calc(100vh-2rem)] w-[54rem] overflow-hidden rounded-xl bg-white shadow-2xl dark:bg-gray-800">
                  <Tab.Group vertical>
                    <div className="flex w-48 shrink-0 flex-col border-r border-gray-200 px-2.5 py-4 dark:border-gray-700">
                      <Dialog.Title className="px-2.5 pb-3 text-left text-[15px] font-semibold text-gray-900 dark:text-gray-100">
                        {t('settings.title')}
                      </Dialog.Title>
                      <Tab.List className="flex flex-col gap-0.5">
                        {tabs.map(({ id, icon: Icon }) => (
                          <Tab
                            key={id}
                            className={({ selected }) =>
                              classNames(
                                'flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400',
                                selected
                                  ? 'bg-gray-100 font-medium text-gray-900 dark:bg-gray-700 dark:text-gray-100'
                                  : 'text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-700/50',
                              )
                            }
                          >
                            <Icon className="h-4 w-4" />
                            {t(`settings.tabs.${id}`)}
                          </Tab>
                        ))}
                      </Tab.List>
                    </div>
                    <div className="relative min-w-0 flex-1 pt-10">
                      <button
                        type="button"
                        onClick={closeModal}
                        aria-label={t('common.closeDialog')}
                        title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
                        className={`absolute right-3 top-3 z-10 ${ICON_BUTTON}`}
                      >
                        <IconX className="h-5 w-5" />
                      </button>
                      <Tab.Panels className="h-full">
                        {tabs.map(({ id, panel: Panel }) => (
                          <Tab.Panel key={id} className="h-full focus:outline-none">
                            <Panel />
                          </Tab.Panel>
                        ))}
                      </Tab.Panels>
                    </div>
                  </Tab.Group>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  )
}
