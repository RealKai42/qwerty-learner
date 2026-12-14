import ChooseWordListDialog from './components/ChooseWordListDialog'
import DictWordsPanel from './components/DictWordsPanel'
import ErrorWordsPanel from './components/ErrorWordsPanel'
import MyWordListsPanel from './components/MyWordListsPanel'
import { useStartWordListPractice } from './hooks/useStartWordListPractice'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import { currentDictInfoAtom, isWordListCenterOpenAtom, wordListCenterTabAtom } from '@/store'
import type { Word } from '@/typings'
import type { IWordListItem } from '@/utils/db/word-list'
import { Dialog, Tab, Transition } from '@headlessui/react'
import classNames from 'classnames'
import { useAtom, useAtomValue } from 'jotai'
import { Fragment, useCallback, useContext, useEffect, useState } from 'react'
import IconX from '~icons/tabler/x'

const TABS = [
  { key: 'dict', label: '词库单词' },
  { key: 'error', label: '生词本' },
  { key: 'mine', label: '我的词单' },
]

/**
 * 「单词列表」弹窗主题（词库单词 / 生词本 / 我的词单）。
 * 自身不再渲染入口按钮，由功能中心（FeatureCenter）打开；
 * 打开时会暂停练习，避免弹窗内的输入影响计时与判定。
 */
export default function WordListCenter() {
  const [isOpen, setIsOpen] = useAtom(isWordListCenterOpenAtom)
  const [tabIndex, setTabIndex] = useAtom(wordListCenterTabAtom)
  const { dispatch } = useContext(TypingContext) ?? {}
  const currentDict = useAtomValue(currentDictInfoAtom)
  const startWordListPractice = useStartWordListPractice()
  const [pendingWord, setPendingWord] = useState<{ word: Word; dict: string } | null>(null)

  useEffect(() => {
    if (!isOpen) return
    dispatch?.({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }, [isOpen, dispatch])

  const closeDialog = useCallback(() => {
    setPendingWord(null)
    setIsOpen(false)
  }, [setIsOpen])

  const handlePractice = useCallback(
    (items: IWordListItem[]) => {
      closeDialog()
      startWordListPractice(items)
    },
    [closeDialog, startWordListPractice],
  )

  const handleAddWord = useCallback((word: Word, dict: string) => {
    setPendingWord({ word, dict })
  }, [])

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={closeDialog}>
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
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="flex h-[82vh] w-[92vw] max-w-[1120px] flex-col overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-gray-800">
                <div className="relative flex shrink-0 items-center justify-between border-b border-neutral-100 bg-stone-50 px-6 py-4 dark:border-neutral-700 dark:bg-gray-900">
                  <div className="flex items-baseline gap-3">
                    <Dialog.Title as="span" className="text-2xl font-bold text-gray-600 dark:text-gray-200">
                      单词列表
                    </Dialog.Title>
                    <span className="text-xs text-gray-400">当前词库：{currentDict.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={closeDialog}
                    title="关闭对话框"
                    className="cursor-pointer text-gray-400 hover:text-gray-600"
                  >
                    <IconX className="h-5 w-5" />
                  </button>
                </div>

                <Tab.Group selectedIndex={tabIndex} onChange={setTabIndex}>
                  <Tab.List className="flex shrink-0 items-center gap-1 border-b border-neutral-100 px-4 dark:border-neutral-700">
                    {TABS.map((tab) => (
                      <Tab
                        key={tab.key}
                        className={({ selected }) =>
                          classNames(
                            'relative -mb-px cursor-pointer border-b-2 px-4 py-3 text-sm font-medium transition-colors focus:outline-none',
                            selected
                              ? 'border-indigo-400 text-indigo-500'
                              : 'border-transparent text-gray-500 hover:text-indigo-400 dark:text-gray-400',
                          )
                        }
                      >
                        {tab.label}
                      </Tab>
                    ))}
                  </Tab.List>

                  <Tab.Panels className="min-h-0 flex-1 overflow-hidden">
                    <Tab.Panel className="flex h-full min-h-0 flex-col focus:outline-none">
                      <DictWordsPanel onAddWord={handleAddWord} />
                    </Tab.Panel>
                    <Tab.Panel className="flex h-full min-h-0 flex-col focus:outline-none">
                      <ErrorWordsPanel onAddWord={handleAddWord} />
                    </Tab.Panel>
                    <Tab.Panel className="flex h-full min-h-0 flex-col focus:outline-none">
                      <MyWordListsPanel onPractice={handlePractice} />
                    </Tab.Panel>
                  </Tab.Panels>
                </Tab.Group>

                <ChooseWordListDialog
                  word={pendingWord?.word ?? null}
                  dict={pendingWord?.dict ?? ''}
                  onClose={() => setPendingWord(null)}
                />
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}
