import { NotationText } from '../WordPanel/components/Word/Notation'
import type { OftenWrong } from './useOftenWrong'
import { WordBookButton, useWordSource } from '@/components/WordBookButton'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { ICON_BUTTON } from '@/components/ui/styles'
import { currentDictInfoAtom, isKunreiShikiEnabledAtom, phoneticConfigAtom } from '@/store'
import type { WordWithIndex } from '@/typings'
import { STRESS, findStress } from '@/utils/cyrillic'
import { useToggleWordBook } from '@/utils/db/word-book'
import { isExamAnswer } from '@/utils/examAnswers'
import { hepburnToKunreiShiki } from '@/utils/kana'
import { stripPhoneticMarks } from '@/utils/phonetic'
import { getPlainWord, getTextLang, getWrittenWord } from '@/utils/writtenWord'
import { useAtomValue } from 'jotai'
import type { MouseEvent, ReactNode } from 'react'
import { Fragment, forwardRef, memo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Dictionaries with more meanings than this for a word have no line for each of them. */
const MAX_MEANING_LINES = 3

/** The tools of a row come with the pointer or the focus. Without a pointer that hovers they are always there. */
const ON_HOVER =
  'opacity-0 focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100'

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
    // Its own button has just played it, and a second time would cut that off.
    else if (!(e.target as Element).closest('button')) wordPronunciationIconRef.current?.play()
  }

  const trans = isWordCovered && isExamAnswer(word, language) ? word.trans.slice(0, 1) : word.trans
  const writtenWord = getWrittenWord(word, language)
  const isNotation = writtenWord !== word.name
  const phonetic =
    phoneticConfig.isOpen &&
    stripPhoneticMarks(phoneticConfig.type === 'uk' ? word.ukphone : phoneticConfig.type === 'us' ? word.usphone : '')
  const typedWord = (
    <TypedWord
      text={language === 'romaji' && isKunreiShiki ? hepburnToKunreiShiki(word.name) : word.name}
      wrongLetters={wrongLetters}
      stress={language === 'ru' ? findStress(word.notation) : undefined}
    />
  )
  const reading = isNotation ? typedWord : phonetic && `[${phonetic}]`

  return (
    <li
      ref={ref}
      tabIndex={isCurrent ? -1 : undefined}
      aria-current={isCurrent || undefined}
      className={`group grid cursor-pointer items-start gap-x-3 rounded-lg py-1.5 pr-1.5 pl-2 transition-colors duration-100 select-text focus:outline-hidden ${
        isCurrent ? 'bg-brand-soft' : 'hover:bg-accent active:bg-accent-press'
      }`}
      style={{ gridTemplateColumns }}
      onPointerEnter={loadSound}
      onClick={handlePlay}
    >
      <div
        className={`relative flex h-6 items-center justify-end text-xs tabular-nums select-none ${
          isCurrent ? 'font-semibold text-brand' : 'text-muted-foreground'
        }`}
      >
        {isWrong && <span className="absolute left-0.5 h-1.5 w-1.5 rounded-full bg-destructive" />}
        {index + 1}
      </div>
      <div className={isStacked ? 'flex min-w-0 flex-col gap-0.5' : 'contents'}>
        <Cell
          isCurrent={isCurrent}
          isCovered={isWordCovered}
          label={t('wordList.showWord', { number: index + 1 })}
          onShow={() => onShowWord(word)}
        >
          <div className={isStacked ? 'flex items-baseline gap-2.5' : ''}>
            <p
              lang={getTextLang(language)}
              className="font-mono text-[17px] leading-6 wrap-break-word text-foreground phone:max-w-full phone:shrink-0"
            >
              {isNotation ? <NotationText notation={writtenWord} className="[&_rt]:text-[11px]" /> : typedWord}
            </p>
            {reading && <p className="text-[13px] leading-5 wrap-break-word text-muted-foreground phone:truncate">{reading}</p>}
          </div>
        </Cell>
        <div className="min-w-0">
          <div className="text-sm leading-6 wrap-break-word text-secondary-foreground">
            {!isStacked && trans.length <= MAX_MEANING_LINES
              ? trans.map((line, i) => (
                  <p key={i}>
                    <Meaning text={line} />
                  </p>
                ))
              : trans.map((line, i) => (
                  <Fragment key={i}>
                    {i > 0 && '；'}
                    <Meaning text={line} />
                  </Fragment>
                ))}
          </div>
          {oftenWrong && <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{t('wordList.oftenWrong', oftenWrong)}</p>}
        </div>
      </div>
      <div className="-my-1 flex justify-end">
        <span className={isSaved || isCurrent ? '' : ON_HOVER}>
          <WordBookButton isSaved={isSaved} onToggle={toggle} />
        </span>
        <span className={isCurrent ? '' : ON_HOVER}>
          <WordPronunciationIcon
            word={word}
            lang={language}
            canLoad={sound !== 'none'}
            autoPlay={sound === 'playing'}
            className={ICON_BUTTON}
            iconClassName="h-[18px] w-[18px]"
            // The name must not give the word away.
            label={
              isWordCovered ? t('wordList.playWord', { number: index + 1 }) : t('wordBook.playWord', { word: getPlainWord(word, language) })
            }
            ref={wordPronunciationIconRef}
          />
        </span>
      </div>
    </li>
  )
})

/** The word with the letters that went wrong in red, and with the stress of a Russian one. */
function TypedWord({ text, wrongLetters = [], stress = [] }: { text: string; wrongLetters?: number[]; stress?: number[] }) {
  const { t } = useTranslation()
  const letters = text.split('').map((letter, index) => (stress.includes(index) ? letter + STRESS : letter))
  if (wrongLetters.length === 0) return <>{letters.join('')}</>
  const numbers = [...wrongLetters].sort((a, b) => a - b).map((index) => index + 1)
  return (
    <>
      {letters.map((letter, index) =>
        wrongLetters.includes(index) ? (
          <span key={index} className={`font-bold text-destructive ${letter === ' ' ? 'underline' : ''}`}>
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

/**
 * The part of speech at the start of a meaning, such as "adj." or "vt. & vi.". What follows is the meaning, and not
 * the rest of a name or a sentence, as in "Math.PI", "path.basename()", "um..." or "Mr. Perry".
 */
const PART_OF_SPEECH = /^((?!(?:mrs?|ms|dr|etc)\.)[a-z]{1,7}\.(?:\s?[&/,]\s?[a-z]{1,7}\.)*)(?![.\w]|\([ -~])\s*(?=\S)/i

/** A meaning with its part of speech in a quieter colour, so that the eye lands on the meaning itself. */
function Meaning({ text }: { text: string }) {
  const match = text.match(PART_OF_SPEECH)
  if (!match) return <>{text}</>
  const partOfSpeech = match[1]
  return (
    <>
      <span className="text-muted-foreground">{partOfSpeech}</span>
      {text.slice(partOfSpeech.length)}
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
    <div ref={cellRef} tabIndex={-1} className="relative min-w-0 focus:outline-hidden">
      <div className={isHidden ? 'invisible opacity-0' : 'opacity-100 motion-safe:transition-opacity motion-safe:duration-200'}>
        {children}
      </div>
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
          // The bar is as high as the word, and a click anywhere in the cell shows it.
          className="group/cover absolute inset-0 rounded-md focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={`absolute inset-x-0 top-0.5 h-5 rounded-[5px] transition-colors ${
              isCurrent
                ? 'bg-indigo-200/70 group-hover/cover:bg-indigo-200 dark:bg-indigo-400/30 dark:group-hover/cover:bg-indigo-400/40'
                : 'bg-gray-200/70 group-hover/cover:bg-gray-200 dark:bg-gray-600/50 dark:group-hover/cover:bg-gray-600/80'
            }`}
          />
        </button>
      )}
    </div>
  )
}

export default memo(WordRow)
