import { NotationText } from '../WordPanel/components/Word/Notation'
import type { OftenWrong } from './useOftenWrong'
import { WordBookButton, useWordSource } from '@/components/WordBookButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { ICON_BUTTON } from '@/components/ui/styles'
import { currentDictInfoAtom, isKunreiShikiEnabledAtom, phoneticConfigAtom } from '@/store'
import type { LanguageType, Word, WordWithIndex } from '@/typings'
import { useToggleWordBook } from '@/utils/db/word-book'
import { hepburnToKunreiShiki } from '@/utils/kana'
import { useAtomValue } from 'jotai'
import type { MouseEvent, ReactNode } from 'react'
import { forwardRef, memo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Dictionaries with more meanings than this for a word have no line for each of them. */
const MAX_MEANING_LINES = 3

/** The tools of a row come with the pointer or the focus. Without a pointer that hovers they are always there. */
const ON_HOVER =
  'opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100'

/** The word as it is written, and not as it is typed. */
export function getWrittenWord(word: Word, language: LanguageType) {
  return (['romaji', 'hapin'].includes(language) && word.notation) || word.name
}

type WordRowProps = {
  word: WordWithIndex
  index: number
  gridTemplateColumns: string
  /** The meaning is under the word, and not beside it. */
  isStacked: boolean
  isCurrent: boolean
  /** It went wrong in this practice. */
  isWrong: boolean
  wrongLetters?: number[]
  oftenWrong?: OftenWrong
  isSaved: boolean
  isWordCovered: boolean
  onShowWord: (word: WordWithIndex) => void
}

const WordRow = forwardRef<HTMLLIElement, WordRowProps>(function WordRow(
  { word, index, gridTemplateColumns, isStacked, isCurrent, isWrong, wrongLetters, oftenWrong, isSaved, isWordCovered, onShowWord },
  ref,
) {
  const { t } = useTranslation()
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)
  // Loading the sounds of all words would slow down the opening of the list. The pointer comes before the click.
  const [sound, setSound] = useState<'none' | 'loaded' | 'playing'>('none')
  const { language } = useAtomValue(currentDictInfoAtom)
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const isKunreiShiki = useAtomValue(isKunreiShikiEnabledAtom)

  const toggle = useToggleWordBook(word, useWordSource(word))

  const loadSound = () => setSound((old) => (old === 'none' ? 'loaded' : old))
  const handlePlay = (e: MouseEvent) => {
    // The click is the end of a selection.
    const selection = window.getSelection()
    if (selection && !selection.isCollapsed && selection.containsNode(e.currentTarget, true)) return
    if (sound === 'none') setSound('playing')
    else wordPronunciationIconRef.current?.play()
  }

  const writtenWord = getWrittenWord(word, language)
  const isNotation = writtenWord !== word.name
  const phonetic = phoneticConfig.isOpen && (phoneticConfig.type === 'uk' ? word.ukphone : phoneticConfig.type === 'us' && word.usphone)
  const typedWord = (
    <TypedWord text={language === 'romaji' && isKunreiShiki ? hepburnToKunreiShiki(word.name) : word.name} wrongLetters={wrongLetters} />
  )
  const reading = isNotation ? typedWord : phonetic && phonetic.trim() && `[${phonetic.trim()}]`

  return (
    <li
      ref={ref}
      tabIndex={isCurrent ? -1 : undefined}
      aria-current={isCurrent || undefined}
      className={`group grid cursor-pointer select-text items-start gap-x-3 rounded-lg px-2 py-1.5 focus:outline-none ${
        isCurrent ? 'bg-indigo-100/70 dark:bg-indigo-500/20' : 'hover:bg-gray-100 dark:hover:bg-gray-700'
      }`}
      style={{ gridTemplateColumns }}
      onPointerEnter={loadSound}
      onClick={handlePlay}
    >
      <div
        className={`relative flex h-6 select-none items-center justify-center text-xs tabular-nums ${
          isCurrent ? 'font-semibold text-indigo-600 dark:text-indigo-300' : 'text-gray-500 dark:text-gray-400'
        }`}
      >
        {index + 1}
        {isWrong && <span className="absolute -left-1.5 h-1.5 w-1.5 rounded-full bg-red-500 dark:bg-red-400" />}
      </div>
      <div className={isStacked ? 'flex min-w-0 flex-col gap-0.5' : 'contents'}>
        <Cell
          isCurrent={isCurrent}
          isCovered={isWordCovered}
          label={t('wordList.showWord', { number: index + 1 })}
          onShow={() => onShowWord(word)}
        >
          <div className={isStacked ? 'flex items-baseline gap-2.5' : ''}>
            <p className="break-words font-mono text-[17px] leading-6 text-gray-900 dark:text-gray-50">
              {isNotation ? <NotationText notation={writtenWord} className="[&_rt]:text-[11px]" /> : typedWord}
            </p>
            {reading && <p className="break-words text-[13px] leading-5 text-gray-500 dark:text-gray-400">{reading}</p>}
          </div>
        </Cell>
        <div className="min-w-0">
          <div className="break-words text-sm leading-[22px] text-gray-600 dark:text-gray-300">
            {!isStacked && word.trans.length <= MAX_MEANING_LINES
              ? word.trans.map((line, i) => <p key={i}>{line}</p>)
              : word.trans.join('；')}
          </div>
          {oftenWrong && <p className="text-xs leading-5 text-gray-500 dark:text-gray-400">{t('wordList.oftenWrong', oftenWrong)}</p>}
        </div>
      </div>
      <div className="-mx-1 -my-1 flex">
        <span className={isSaved || isCurrent ? '' : ON_HOVER}>
          <WordBookButton isSaved={isSaved} onToggle={toggle} />
        </span>
        <span className={ON_HOVER}>
          <WordPronunciationIcon
            word={word}
            lang={language}
            canLoad={sound !== 'none'}
            autoPlay={sound === 'playing'}
            className={ICON_BUTTON}
            iconClassName="h-[18px] w-[18px]"
            // The name must not give the word away.
            label={isWordCovered ? t('wordList.playWord', { number: index + 1 }) : t('wordBook.playWord', { word: writtenWord })}
            ref={wordPronunciationIconRef}
          />
        </span>
      </div>
    </li>
  )
})

/** The word with the letters that went wrong in red. */
function TypedWord({ text, wrongLetters = [] }: { text: string; wrongLetters?: number[] }) {
  const { t } = useTranslation()
  if (wrongLetters.length === 0) return <>{text}</>
  const numbers = [...wrongLetters].sort((a, b) => a - b).map((index) => index + 1)
  return (
    <>
      {text.split('').map((letter, index) =>
        wrongLetters.includes(index) ? (
          <span key={index} className={`font-bold text-red-600 dark:text-red-400 ${letter === ' ' ? 'underline' : ''}`}>
            {letter}
          </span>
        ) : (
          letter
        ),
      )}
      <span className="sr-only">{t('wordList.wrongLetters', { numbers: numbers.join(', ') })}</span>
    </>
  )
}

type CellProps = { isCurrent: boolean; isCovered: boolean; label: string; onShow?: () => void; children: ReactNode }

/** A covered word keeps its size, so that the list does not move. A click shows it. */
function Cell({ isCurrent, isCovered, label, onShow, children }: CellProps) {
  const [isShown, setIsShown] = useState(false)
  const cellRef = useRef<HTMLDivElement>(null)

  const isHidden = isCovered && !isShown
  return (
    <div ref={cellRef} tabIndex={-1} className="relative min-w-0 focus:outline-none">
      <div className={isHidden ? 'invisible' : ''}>{children}</div>
      {isHidden && (
        <button
          type="button"
          aria-label={label}
          onClick={(e) => {
            e.stopPropagation()
            // The button goes away, and the focus would go with it.
            cellRef.current?.focus({ preventScroll: true })
            setIsShown(true)
            onShow?.()
          }}
          className={`absolute inset-x-0 inset-y-0.5 rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
            isCurrent
              ? 'bg-indigo-200/80 hover:bg-indigo-300/70 dark:bg-indigo-400/40 dark:hover:bg-indigo-400/50'
              : 'bg-gray-200/80 hover:bg-gray-300/80 dark:bg-gray-600/60 dark:hover:bg-gray-600'
          }`}
        />
      )}
    </div>
  )
}

export default memo(WordRow)
