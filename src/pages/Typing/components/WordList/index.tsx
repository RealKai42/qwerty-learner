import { CurrentWordContext, PracticeStatusContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import SkippedNote from '../SkippedNote'
import WordCard from './WordCard'
import Drawer from '@/components/Drawer'
import { SidebarButton } from '@/components/PracticeSidebar'
import { ICON_BUTTON } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import { currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import { getChapterName } from '@/utils'
import { useWordsInWordBook } from '@/utils/db/word-book'
import { Dialog } from '@headlessui/react'
import * as ScrollArea from '@radix-ui/react-scroll-area'
import { useAtomValue } from 'jotai'
import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ListIcon from '~icons/tabler/list'
import IconX from '~icons/tabler/x'

export default function WordList({ skippedCount }: { skippedCount: number }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words } = useContext(PracticeStatusContext)!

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
      <SidebarButton Icon={ListIcon} text={t('sidebar.wordList')} label={t('header.wordList')} onClick={openModal} />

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
          <SkippedNote className="-mt-1 mb-2 ml-5 w-fit" total={words.length + skippedCount} skippedCount={skippedCount} />
        )}
        <ScrollArea.Root className="flex-1 select-none overflow-y-auto ">
          <ScrollArea.Viewport className="h-full w-full px-3">
            <WordCards />
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar className="flex touch-none select-none bg-transparent " orientation="vertical"></ScrollArea.Scrollbar>
        </ScrollArea.Root>
      </Drawer>
    </>
  )
}

/** Only the open list follows the practice. */
function WordCards() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index: currentIndex } = useContext(CurrentWordContext)!
  const { language } = useAtomValue(currentDictInfoAtom)
  const savedWords = useWordsInWordBook(words, language)
  const containerRef = useRef<HTMLDivElement>(null)

  // The list opens at the current word. A layout effect is too early: the dialog is not on the page yet, and has no size.
  useEffect(() => {
    const list = containerRef.current?.closest('[data-radix-scroll-area-viewport]')
    const card = containerRef.current?.children[currentIndex]
    if (!list || !card) return
    const listBox = list.getBoundingClientRect()
    const cardBox = card.getBoundingClientRect()
    list.scrollTop += cardBox.top + cardBox.height / 2 - (listBox.top + listBox.height / 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={containerRef} className="flex h-full w-full flex-col">
      {words.map((word, index) => (
        <WordCard word={word} key={`${word.name}_${index}`} isActive={currentIndex === index} isSaved={savedWords.has(word)} />
      ))}
    </div>
  )
}
