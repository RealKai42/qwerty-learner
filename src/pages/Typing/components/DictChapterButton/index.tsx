import Tooltip from '@/components/Tooltip'
import { TOOL_BUTTON } from '@/components/ui/styles'
import { currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { getChapterName } from '@/utils'
import range from '@/utils/range'
import { Listbox, Transition } from '@headlessui/react'
import { useAtom, useAtomValue } from 'jotai'
import { Fragment } from 'react'
import { NavLink } from 'react-router-dom'
import IconCheck from '~icons/tabler/check'
import IconChevronDown from '~icons/tabler/chevron-down'

const CHIP = `${TOOL_BUTTON} text-gray-800 dark:text-gray-100`

export const DictChapterButton = () => {
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const chapterCount = currentDictInfo.chapterCount
  const isReviewMode = useAtomValue(isReviewModeAtom)

  const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
    if (event.key === ' ') {
      event.preventDefault()
    }
  }
  return (
    <div className="flex min-w-0 items-center">
      <Tooltip content="词典切换" placement="bottom" className="min-w-0">
        <NavLink className={CHIP} to="/gallery">
          <span className="max-w-[8rem] truncate lg:max-w-[16rem]">{currentDictInfo.name}</span>
          {isReviewMode && <span className="shrink-0">错题复习</span>}
        </NavLink>
      </Tooltip>
      {!isReviewMode && (
        <Tooltip content="章节切换" placement="bottom" className="shrink-0">
          <Listbox value={currentChapter} onChange={setCurrentChapter}>
            <Listbox.Button onKeyDown={handleKeyDown} className={CHIP}>
              {getChapterName(currentDictInfo, currentChapter)}
              <IconChevronDown className="h-3.5 w-3.5 text-gray-400" />
            </Listbox.Button>
            <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
              <Listbox.Options className={`listbox-options z-30 ${currentDictInfo.sections ? 'w-48' : 'w-32'}`}>
                {range(0, chapterCount, 1).map((index) => (
                  <Listbox.Option key={index} value={index}>
                    {({ selected }) => (
                      <div className="group flex cursor-pointer items-center justify-between">
                        {selected ? (
                          <span className="listbox-options-icon">
                            <IconCheck className="focus:outline-none" />
                          </span>
                        ) : null}
                        <span>{getChapterName(currentDictInfo, index)}</span>
                      </div>
                    )}
                  </Listbox.Option>
                ))}
              </Listbox.Options>
            </Transition>
          </Listbox>
        </Tooltip>
      )}
    </div>
  )
}
