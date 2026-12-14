import Tooltip from '@/components/Tooltip'
import {
  currentChapterAtom,
  currentDictInfoAtom,
  ignoreProficiencyAtom,
  isMarkdownPracticeAtom,
  isReviewModeAtom,
  listChapterCountAtom,
  listPracticeAtom,
  markdownChapterCountAtom,
  markdownPracticeAtom,
} from '@/store'
import range from '@/utils/range'
import { Listbox, Transition } from '@headlessui/react'
import { useAtom, useAtomValue } from 'jotai'
import { Fragment } from 'react'
import { NavLink } from 'react-router-dom'
import IconCheck from '~icons/tabler/check'

export const DictChapterButton = () => {
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const markdownChapterCount = useAtomValue(markdownChapterCountAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const listChapterCount = useAtomValue(listChapterCountAtom)
  const [ignoreProficiency, setIgnoreProficiency] = useAtom(ignoreProficiencyAtom)
  const chapterCount = isMarkdownPractice
    ? Math.max(1, markdownChapterCount)
    : listPractice
    ? Math.max(1, listChapterCount)
    : currentDictInfo.chapterCount

  const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
    if (event.key === ' ') {
      event.preventDefault()
    }
  }
  return (
    <>
      <Tooltip content={isMarkdownPractice ? '返回 Markdown 列表' : '词典切换'}>
        <NavLink
          className="block rounded-lg px-3 py-1 text-lg transition-colors duration-300 ease-in-out hover:bg-indigo-400 hover:text-white focus:outline-none dark:text-white dark:text-opacity-60 dark:hover:text-opacity-100"
          to={isMarkdownPractice ? '/markdown' : '/gallery'}
        >
          {isMarkdownPractice ? markdownPractice?.name ?? 'Markdown' : listPractice?.name ?? currentDictInfo.name}{' '}
          {isReviewMode && !listPractice && '错题复习'}
        </NavLink>
      </Tooltip>
      {(isMarkdownPractice || listPractice) && (
        <Tooltip content={ignoreProficiency ? '当前为全量重练，无视熟练度' : '无视熟练度，立刻重新生成全量章节'}>
          <button
            type="button"
            onClick={() => {
              setIgnoreProficiency(!ignoreProficiency)
              setCurrentChapter(0)
            }}
            className="rounded-lg px-3 py-1 text-sm text-gray-500 transition-colors duration-300 hover:bg-indigo-400 hover:text-white dark:text-gray-300 dark:hover:text-white"
          >
            {ignoreProficiency ? '恢复按熟练度' : '全量重练'}
          </button>
        </Tooltip>
      )}
      {(!isReviewMode || listPractice) && (
        <Tooltip content="章节切换">
          <Listbox value={currentChapter} onChange={setCurrentChapter}>
            <Listbox.Button
              onKeyDown={handleKeyDown}
              className="rounded-lg px-3 py-1 text-lg transition-colors duration-300 ease-in-out hover:bg-indigo-400 hover:text-white focus:outline-none dark:text-white dark:text-opacity-60 dark:hover:text-opacity-100"
            >
              第 {currentChapter + 1} 章
            </Listbox.Button>
            <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
              <Listbox.Options className="listbox-options z-10 w-32">
                {range(0, chapterCount, 1).map((index) => (
                  <Listbox.Option key={index} value={index}>
                    {({ selected }) => (
                      <div className="group flex cursor-pointer items-center justify-between">
                        {selected ? (
                          <span className="listbox-options-icon">
                            <IconCheck className="focus:outline-none" />
                          </span>
                        ) : null}
                        <span>第 {index + 1} 章</span>
                      </div>
                    )}
                  </Listbox.Option>
                ))}
              </Listbox.Options>
            </Transition>
          </Listbox>
        </Tooltip>
      )}
    </>
  )
}
