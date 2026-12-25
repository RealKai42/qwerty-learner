import { markShown } from '../../shownWords'
import { TypingContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import SkippedNote from '../SkippedNote'
import WordRow, { getWrittenWord } from './WordRow'
import Drawer from '@/components/Drawer'
import { SidebarButton } from '@/components/PracticeSidebar'
import { ICON_BUTTON, TOOL_ON } from '@/components/ui/styles'
import { useStableCallback } from '@/hooks/useStableCallback'
import { getDictionaryName } from '@/i18n/dictionary'
import { activeDictationConfigAtom, currentChapterAtom, currentDictInfoAtom, isReviewModeAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { getChapterName } from '@/utils'
import { useWordsInWordBook } from '@/utils/db/word-book'
import { Dialog } from '@headlessui/react'
import { useAtomValue } from 'jotai'
import type { RefObject } from 'react'
import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconEye from '~icons/tabler/eye'
import IconEyeOff from '~icons/tabler/eye-off'
import ListIcon from '~icons/tabler/list'
import IconX from '~icons/tabler/x'

export default function WordList({ skippedCount }: { skippedCount: number }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!
  const listRef = useRef<HTMLDivElement>(null)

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

      <Drawer open={isOpen} onClose={closeModal} initialFocus={listRef} classNames="max-w-[calc(100vw-3rem)] bg-white dark:bg-gray-800">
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
        <List skippedCount={skippedCount} listRef={listRef} />
      </Drawer>
    </>
  )
}

type ListProps = { skippedCount: number; listRef: RefObject<HTMLDivElement> }

/** Room for 19 letters. With a longer word, such as a name in a programming dictionary, the meanings are under the words. */
const MAX_WORD_WIDTH = 204
const MIN_WORD_WIDTH = 124

/** Only the open list follows the practice. It is a new one each time, so nothing stays covered from the last time. */
function List({ skippedCount, listRef }: ListProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const { words, index: currentIndex, userInputLogs } = state.chapterData
  const { language } = useAtomValue(currentDictInfoAtom)
  const savedWords = useWordsInWordBook(words, language)

  // In dictation, the list must not give away the words that are still to come.
  const { isOpen: isDictation } = useAtomValue(activeDictationConfigAtom)
  const [coveredWords, setCoveredWords] = useState<'none' | 'unpracticed' | 'all'>(isDictation ? 'unpracticed' : 'none')
  const [areMeaningsCovered, setAreMeaningsCovered] = useState(false)

  const isPracticed = (index: number) => index !== currentIndex && userInputLogs[index]?.correctCount > 0
  const practicedCount = words.filter((_, index) => isPracticed(index)).length

  // The list opens at the current word. A layout effect is too early: the dialog is not on the page yet, and has no size.
  useEffect(() => {
    const list = listRef.current
    const row = list?.querySelector('[aria-current]')
    if (!list || !row) return
    const listBox = list.getBoundingClientRect()
    const rowBox = row.getBoundingClientRect()
    list.scrollTop += rowBox.top + rowBox.height / 2 - (listBox.top + listBox.height / 2)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showAllWords = () => {
    if (isDictation) markShown(words, state.practiceId)
    setCoveredWords('none')
  }
  const onShowWord = useStableCallback((word: WordWithIndex) => {
    if (isDictation) markShown([word], state.practiceId)
  })

  const wordWidth = getWordWidth(words.map((word) => (word.notation ? getWrittenWord(word, language).replace(/\(.+?\)/g, '') : word.name)))
  const isStacked = wordWidth > MAX_WORD_WIDTH
  const gridTemplateColumns = isStacked
    ? '1.5rem minmax(0, 1fr) 4rem'
    : `1.5rem ${Math.max(wordWidth, MIN_WORD_WIDTH) / 16}rem minmax(0, 1fr) 4rem`

  // The dictionary is still loading or could not be loaded, or all its words are known.
  if (words.length === 0) {
    return (
      <div ref={listRef} tabIndex={-1} className="px-5 text-sm text-gray-500 focus:outline-none dark:text-gray-400">
        {t('wordList.empty')}
      </div>
    )
  }

  return (
    <>
      <div className="-mt-1.5 flex flex-wrap gap-x-3 px-5 text-sm text-gray-500 dark:text-gray-400">
        <span>{t(practicedCount > 0 ? 'wordList.progress' : 'wordList.total', { total: words.length, practiced: practicedCount })}</span>
        {skippedCount > 0 && <SkippedNote total={words.length + skippedCount} skippedCount={skippedCount} />}
      </div>
      <div
        className={`mx-3 shrink-0 gap-x-3 border-b border-gray-200 px-2 pb-1.5 pt-3 dark:border-gray-700 ${
          isStacked ? 'flex pl-11' : 'grid'
        }`}
        style={{ gridTemplateColumns }}
      >
        <CoverButton
          isCovered={coveredWords !== 'none'}
          text={t(coveredWords === 'none' ? 'wordList.coverWords' : 'wordList.showWords')}
          onClick={coveredWords === 'none' ? () => setCoveredWords('all') : showAllWords}
          className="col-start-2"
        />
        <CoverButton
          isCovered={areMeaningsCovered}
          text={t(areMeaningsCovered ? 'wordList.showMeanings' : 'wordList.coverMeanings')}
          onClick={() => setAreMeaningsCovered(!areMeaningsCovered)}
        />
      </div>
      {/* It has the focus when the list opens, so that the arrow keys scroll it. */}
      <div ref={listRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto px-3 py-1.5 focus:outline-none">
        <ol className="grid" style={{ gridTemplateColumns: '100%' }}>
          {words.map((word, index) => (
            <WordRow
              key={`${word.name}_${index}`}
              word={word}
              index={index}
              gridTemplateColumns={gridTemplateColumns}
              isStacked={isStacked}
              isCurrent={currentIndex === index}
              isPracticed={isPracticed(index)}
              wrongCount={userInputLogs[index]?.wrongCount ?? 0}
              isSaved={savedWords.has(word)}
              isWordCovered={coveredWords === 'all' || (coveredWords === 'unpracticed' && !isPracticed(index))}
              isMeaningCovered={areMeaningsCovered}
              onShowWord={onShowWord}
            />
          ))}
        </ol>
      </div>
    </>
  )
}

/** The width of the longest word in pixels, with letters of 17 px. */
function getWordWidth(words: string[]) {
  const widths = words.map((word) => Array.from(word).reduce((width, char) => width + (char > '\u2e7f' ? 17 : 10.3), 0))
  return Math.ceil(Math.max(0, ...widths)) + 6
}

type CoverButtonProps = { isCovered: boolean; text: string; onClick: () => void; className?: string }

function CoverButton({ isCovered, text, onClick, className = '' }: CoverButtonProps) {
  const Icon = isCovered ? IconEye : IconEyeOff
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-ml-1.5 flex h-7 w-fit items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[13px] transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:hover:bg-gray-700 ${
        isCovered ? TOOL_ON : 'text-gray-500 dark:text-gray-400'
      } ${className}`}
    >
      <Icon className="h-4 w-4" />
      {text}
    </button>
  )
}
