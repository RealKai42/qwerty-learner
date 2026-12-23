import { TypingContext, TypingStateActionType } from '../../store'
import SkippedNote from '../SkippedNote'
import WordCard from './WordCard'
import Drawer from '@/components/Drawer'
import Tooltip from '@/components/Tooltip'
import { ICON_BUTTON } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { getChapterName } from '@/utils'
import { Dialog } from '@headlessui/react'
import * as ScrollArea from '@radix-ui/react-scroll-area'
import { useAtomValue } from 'jotai'
import { useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ListIcon from '~icons/tabler/list'
import IconX from '~icons/tabler/x'

export default function WordList({ skippedCount }: { skippedCount: number }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!

  const [isOpen, setIsOpen] = useState(false)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const title = `${getDictionaryName(currentDictInfo)} ${
    isReviewMode ? t('header.reviewMode') : getChapterName(currentDictInfo, currentChapter)
  }`

  function closeModal() {
    setIsOpen(false)
  }

  function openModal() {
    setIsOpen(true)
    dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }

  return (
    <>
      <Tooltip content={t('header.wordList')} placement="top" className="!absolute left-5 top-[50%] z-20">
        <button
          type="button"
          onClick={openModal}
          aria-label={t('header.wordList')}
          className="fixed left-0 top-[50%] z-20 rounded-r-lg border border-l-0 border-gray-200 bg-white px-1.5 py-3 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
        >
          <ListIcon className="h-5 w-5" />
        </button>
      </Tooltip>

      <Drawer open={isOpen} onClose={closeModal} classNames="bg-white dark:bg-gray-800">
        <Dialog.Title
          as="h3"
          className="flex items-center justify-between py-3 pl-5 pr-3 text-[17px] font-semibold leading-6 text-gray-900 dark:text-gray-100"
        >
          {title}
          <button
            type="button"
            onClick={closeModal}
            aria-label={t('header.closeWordList')}
            title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
            className={ICON_BUTTON}
          >
            <IconX className="h-5 w-5" />
          </button>
        </Dialog.Title>
        {skippedCount > 0 && (
          <SkippedNote
            className="-mt-1 mb-2 ml-5 w-fit"
            total={state.chapterData.words.length + skippedCount}
            skippedCount={skippedCount}
          />
        )}
        <ScrollArea.Root className="flex-1 select-none overflow-y-auto ">
          <ScrollArea.Viewport className="h-full w-full px-3">
            <div className="flex h-full w-full flex-col ">
              {state.chapterData.words?.map((word, index) => {
                return <WordCard word={word} key={`${word.name}_${index}`} isActive={state.chapterData.index === index} />
              })}
            </div>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar className="flex touch-none select-none bg-transparent " orientation="vertical"></ScrollArea.Scrollbar>
        </ScrollArea.Root>
      </Drawer>
    </>
  )
}
