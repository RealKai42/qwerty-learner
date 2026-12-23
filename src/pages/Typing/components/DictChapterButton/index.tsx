import Tooltip from '@/components/Tooltip'
import { getDictionaryName } from '@/i18n/dictionary'
import { currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { getChapterName } from '@/utils'
import range from '@/utils/range'
import { Listbox, Transition } from '@headlessui/react'
import { useAtom, useAtomValue } from 'jotai'
import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import IconCheck from '~icons/tabler/check'

export const DictChapterButton = () => {
  const { t } = useTranslation()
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
    <>
      <Tooltip content={t('header.switchDictionary')}>
        <NavLink
          className="block max-w-[5rem] truncate rounded-lg px-1.5 py-1 text-base transition-colors duration-300 ease-in-out hover:bg-indigo-400 hover:text-white focus:outline-none dark:text-white dark:text-opacity-60 dark:hover:text-opacity-100 md:max-w-[10rem] lg:max-w-[12rem] lg:px-3 lg:text-lg xl:max-w-[10rem] 2xl:max-w-[14rem]"
          to="/gallery"
          title={getDictionaryName(currentDictInfo)}
        >
          {getDictionaryName(currentDictInfo)} {isReviewMode && t('header.reviewMode')}
        </NavLink>
      </Tooltip>
      {!isReviewMode && (
        <Tooltip content={t('header.switchChapter')}>
          <Listbox value={currentChapter} onChange={setCurrentChapter}>
            <Listbox.Button
              onKeyDown={handleKeyDown}
              className="block max-w-[6rem] truncate rounded-lg px-1.5 py-1 text-base transition-colors duration-300 ease-in-out hover:bg-indigo-400 hover:text-white focus:outline-none dark:text-white dark:text-opacity-60 dark:hover:text-opacity-100 md:max-w-[8rem] lg:max-w-[10rem] lg:px-3 lg:text-lg"
            >
              {getChapterName(currentDictInfo, currentChapter)}
            </Listbox.Button>
            <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
              <Listbox.Options className={`listbox-options z-10 ${currentDictInfo.sections ? 'w-48' : 'w-32'}`}>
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
    </>
  )
}
