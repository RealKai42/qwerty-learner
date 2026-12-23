import { TypingContext, TypingStateActionType } from '../../store'
import AdvancedSetting from './AdvancedSetting'
import DataSetting from './DataSetting'
import HotkeySetting from './HotkeySetting'
import SoundSetting from './SoundSetting'
import { ICON_BUTTON, TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import ViewSetting from '@/pages/Typing/components/Setting/ViewSetting'
import { Dialog, Tab, Transition } from '@headlessui/react'
import classNames from 'classnames'
import { Fragment, useContext, useState } from 'react'
import IconAdjustmentsHorizontal from '~icons/tabler/adjustments-horizontal'
import IconDatabase from '~icons/tabler/database'
import IconKeyboard from '~icons/tabler/keyboard'
import IconPalette from '~icons/tabler/palette'
import IconSettings from '~icons/tabler/settings'
import IconVolume from '~icons/tabler/volume'
import IconX from '~icons/tabler/x'

const tabs = [
  { name: '声音', icon: IconVolume, panel: SoundSetting },
  { name: '练习', icon: IconAdjustmentsHorizontal, panel: AdvancedSetting },
  { name: '外观', icon: IconPalette, panel: ViewSetting },
  { name: '快捷键', icon: IconKeyboard, panel: HotkeySetting },
  { name: '数据', icon: IconDatabase, panel: DataSetting },
]

export default function Setting() {
  const [isOpen, setIsOpen] = useState(false)
  const { dispatch } = useContext(TypingContext) ?? {}

  function closeModal() {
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
      <button type="button" onClick={openModal} className={`${TOOL_BUTTON} ${TOOL_OFF}`} title="打开设置对话框">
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
                        设置
                      </Dialog.Title>
                      <Tab.List className="flex flex-col gap-0.5">
                        {tabs.map(({ name, icon: Icon }) => (
                          <Tab
                            key={name}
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
                            {name}
                          </Tab>
                        ))}
                      </Tab.List>
                    </div>
                    <div className="relative min-w-0 flex-1 pt-10">
                      <button
                        type="button"
                        onClick={closeModal}
                        aria-label="关闭对话框"
                        title="关闭（Esc）"
                        className={`absolute right-3 top-3 z-10 ${ICON_BUTTON}`}
                      >
                        <IconX className="h-5 w-5" />
                      </button>
                      <Tab.Panels className="h-full">
                        {tabs.map(({ name, panel: Panel }) => (
                          <Tab.Panel key={name} className="h-full focus:outline-none">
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
