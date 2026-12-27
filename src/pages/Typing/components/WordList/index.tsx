import { markShown } from '../../shownWords'
import { CurrentWordContext, TypingContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import SkippedNote from '../SkippedNote'
import WordRow, { getWrittenWord } from './WordRow'
import { useLoadPastRecords, useOftenWrong } from './useOftenWrong'
import Drawer from '@/components/Drawer'
import { SidebarButton } from '@/components/PracticeSidebar'
import { ICON_BUTTON } from '@/components/ui/styles'
import { useStableCallback } from '@/hooks/useStableCallback'
import { getDictionaryName } from '@/i18n/dictionary'
import { activeDictationConfigAtom, currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { getChapterName } from '@/utils'
import { useWordsInWordBook } from '@/utils/db/word-book'
import { isControlChosenByKeyboard } from '@/utils/hotkeys'
import { Dialog } from '@headlessui/react'
import { useAtomValue } from 'jotai'
import type { RefObject } from 'react'
import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ListIcon from '~icons/tabler/list'
import IconX from '~icons/tabler/x'

type WordListProps = {
  skippedCount: number
  /** Why there are no words. */
  emptyText: string
}

export default function WordList({ skippedCount, emptyText }: WordListProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const focusRef = useRef<HTMLElement>(null)
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, practiceId } = useContext(CurrentWordContext)!
  useLoadPastRecords(words, practiceId)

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

      <Drawer open={isOpen} onClose={closeModal} initialFocus={focusRef} classNames="max-w-[calc(100vw-3rem)] bg-white dark:bg-gray-800">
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
        <List skippedCount={skippedCount} emptyText={emptyText} focusRef={focusRef} />
      </Drawer>
    </>
  )
}

type ListProps = WordListProps & {
  /** Without the room for two columns, the meanings are always under the words. */
  isNarrow?: boolean
  /** What has the focus when the list opens. */
  focusRef: RefObject<HTMLElement>
}

/** Room for 19 letters. With a longer word that has no space, such as a name in a programming dictionary, the meanings are under the words. */
const MAX_WORD_WIDTH = 204
const MIN_WORD_WIDTH = 124

/** Only the open list follows the practice. It is a new one each time, so nothing stays covered from the last time. */
export function List({ skippedCount, emptyText, focusRef, isNarrow = false }: ListProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const { words, index: currentIndex, userInputLogs } = state.chapterData
  const { language } = useAtomValue(currentDictInfoAtom)
  const savedWords = useWordsInWordBook(words, language)

  // In dictation, the list must not give away the words that are still to come.
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const oftenWrong = useOftenWrong(state.chapterData, state.practiceId, language)

  const isPracticed = (index: number) => index !== currentIndex && userInputLogs[index]?.correctCount > 0
  const wrongCount = userInputLogs.filter((log) => log.wrongCount > 0).length

  // The words that are on show at once were typed already, but going back to one is not typing it from memory.
  useEffect(() => {
    if (isDictation)
      markShown(
        words.filter((_, index) => isPracticed(index)),
        state.practiceId,
      )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const listRef = useRef<HTMLDivElement>(null)
  // The line under the heading is only there while words are under it.
  const [isScrolled, setIsScrolled] = useState(false)
  const isEmpty = words.length === 0
  const wasEmptyRef = useRef(isEmpty)
  const centeredTopRef = useRef<number>()
  // The list opens at the current word. A layout effect is too early: the dialog is not on the page yet, and has no size.
  useEffect(() => {
    const list = listRef.current
    const row = focusRef.current
    if (!list || !row) return
    // The notes about earlier mistakes can come late. Someone who scrolled in the meantime stays there.
    if (centeredTopRef.current !== undefined && Math.abs(list.scrollTop - centeredTopRef.current) > 1) return
    const listBox = list.getBoundingClientRect()
    const rowBox = row.getBoundingClientRect()
    list.scrollTop += rowBox.top + rowBox.height / 2 - (listBox.top + listBox.height / 2)
    centeredTopRef.current = list.scrollTop
    // The words came after the list had opened, and the focus went away with the message.
    if (wasEmptyRef.current) row.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEmpty, oftenWrong])

  // The browser moves the list a moment after the key or the wheel. Putting the current word in the middle would stop that.
  const onStartScroll = () => (centeredTopRef.current = -Infinity)

  const onShowWord = useStableCallback((word: WordWithIndex) => {
    if (isDictation) markShown([word], state.practiceId)
  })

  // After a click on a button, the keys scroll the list again. Someone who chose the button with Tab stays there.
  const focusList = () => {
    if (!isControlChosenByKeyboard()) focusRef.current?.focus({ preventScroll: true })
  }

  // The sound button gives up the focus after a click, and the bookmark would take the next Space.
  const keepFocus = () => {
    window.setTimeout(() => {
      const { activeElement } = document
      if (!listRef.current?.contains(activeElement) || activeElement?.matches('button')) focusList()
    })
  }

  const writtenWords = words.map((word) => (word.notation ? getWrittenWord(word, language).replace(/\(.+?\)/g, '') : word.name))
  // A phrase goes on in the next line.
  const isStacked = isNarrow || getWidth(writtenWords.flatMap((word) => word.split(/[ -]/))) > MAX_WORD_WIDTH
  const wordWidth = Math.min(Math.max(getWidth(writtenWords), MIN_WORD_WIDTH), MAX_WORD_WIDTH)
  const gridTemplateColumns = isStacked
    ? `1.75rem minmax(0, 1fr) ${isNarrow ? '5.5rem' : '4rem'}`
    : `1.75rem ${wordWidth / 16}rem minmax(0, 1fr) 4rem`

  if (isEmpty) {
    return (
      <div
        ref={focusRef as RefObject<HTMLDivElement>}
        tabIndex={-1}
        className="px-5 text-sm text-gray-500 focus:outline-hidden dark:text-gray-400"
      >
        {emptyText}
      </div>
    )
  }

  return (
    <>
      <div className="-mt-1 flex flex-wrap items-center gap-x-3 px-5 text-[13px] leading-5 text-gray-500 dark:text-gray-400">
        <span>{t('wordList.place', { number: currentIndex + 1, total: words.length })}</span>
        {wrongCount > 0 && (
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 dark:bg-red-400" />
            {t('wordList.mistakes', { wrong: wrongCount })}
          </span>
        )}
        {skippedCount > 0 && <SkippedNote total={words.length + skippedCount} skippedCount={skippedCount} />}
      </div>
      <div
        ref={listRef}
        onClickCapture={keepFocus}
        onKeyDown={onStartScroll}
        onWheel={onStartScroll}
        onScroll={(e) => setIsScrolled(e.currentTarget.scrollTop > 0)}
        className={`mt-3 min-h-0 flex-1 overflow-y-auto border-t px-3 pb-6 pt-1 transition-colors duration-200 ${
          isScrolled ? 'border-gray-200 dark:border-gray-700' : 'border-transparent'
        }`}
      >
        <ol className="grid" style={{ gridTemplateColumns: '100%' }}>
          {words.map((word, index) => (
            <WordRow
              key={`${word.name}_${index}`}
              ref={currentIndex === index ? (focusRef as RefObject<HTMLLIElement>) : undefined}
              word={word}
              index={index}
              gridTemplateColumns={gridTemplateColumns}
              isStacked={isStacked}
              isCurrent={currentIndex === index}
              isWrong={userInputLogs[index]?.wrongCount > 0}
              wrongLetters={userInputLogs[index]?.wrongLetters}
              oftenWrong={oftenWrong.get(word.name)}
              isSaved={savedWords.has(word)}
              isWordCovered={isDictation && !isPracticed(index)}
              onShowWord={onShowWord}
            />
          ))}
        </ol>
      </div>
    </>
  )
}

/** The width of the longest text in pixels, with letters of 17 px. */
function getWidth(words: string[]) {
  const widths = words.map((word) => Array.from(word).reduce((width, char) => width + (char > '\u2e7f' ? 17 : 10.3), 0))
  return Math.ceil(Math.max(0, ...widths)) + 6
}
