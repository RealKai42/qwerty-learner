import Tooltip from '@/components/Tooltip'
import { useWordSource } from '@/components/WordBookButton'
import { Kbd } from '@/components/ui/kbd'
import { useFadeOnChange } from '@/components/ui/motion'
import { FOCUS_RING, ICON_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import { fontSizeConfigAtom, hotkeyConfigAtom, isTextSelectableAtom } from '@/store'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { Word, WordExample, WordNote } from '@/typings'
import { splitAtWord, toForm } from '@/utils/exampleWord'
import { formatHotkey } from '@/utils/hotkeys'
import { examplesFetcher, getExampleUrl, getNotesUrl, getWordLookupKey, notesFetcher } from '@/utils/wordListFetcher'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { memo, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import useSWR from 'swr'
import IconEyeOff from '~icons/tabler/eye-off'

/** The largest translations leave no room for a sentence of the same size. */
const MAX_FONT_SIZE = 24

type ExampleProps = {
  word: Word
  /** The words of the chapter. */
  words: Word[]
  showTrans: boolean
  /** In dictation, the sentence must not give the word away. */
  isWordHidden: boolean
  onHide: () => void
  /** The pointer is on the way to the notes. */
  onLook: (isLooking: boolean) => void
}

/** Tracks /notes/ URLs already fetched in this session so subsequent words read SWR cache without eager downloads. */
const loadedNotesUrls = new Set<string>()

export function useDictExample(dictId: string | undefined, wordName: string | undefined, notation?: string) {
  const exampleUrl = dictId ? getExampleUrl(dictId) : undefined
  const { data: examples } = useSWR(exampleUrl ?? null, examplesFetcher, { revalidateOnFocus: false })
  const key = wordName ? getWordLookupKey(wordName, notation) : undefined
  const example = exampleUrl && wordName && key ? (examples?.[key] ?? examples?.[wordName]) : undefined
  return { exampleUrl, examplesLoaded: examples !== undefined, example }
}

/** Lazily loads a dictionary's AI collocations & memory tips only when `enabled` becomes true (hover/focus/dialog). */
export function useDictNote(dictId: string | undefined, wordName: string | undefined, notation: string | undefined, enabled: boolean) {
  const notesUrl = dictId ? getNotesUrl(dictId) : undefined
  const shouldFetch = Boolean(notesUrl && (enabled || loadedNotesUrls.has(notesUrl)))
  const { data: notes, isLoading } = useSWR(shouldFetch ? notesUrl : null, notesFetcher, {
    revalidateOnFocus: false,
    onSuccess: () => {
      if (notesUrl) loadedNotesUrls.add(notesUrl)
    },
  })
  const key = wordName ? getWordLookupKey(wordName, notation) : undefined
  const note = notes && wordName && key ? (notes[key] ?? notes[wordName]) : undefined
  return { notesUrl, notesLoaded: notes !== undefined, isLoading, note }
}

/** The languages whose sentences say how their word is written there. */
const LANGUAGES_WITH_FORMS = ['de', 'ko', 'fr', 'es', 'ru', 'it', 'pt', 'id']

/** The sentence in parts, with its word apart. The word of a sentence in Japanese or in code is not looked for. */
const splitExample = ({ en, text, lang, form }: WordExample, word: string) =>
  en || (text && lang && LANGUAGES_WITH_FORMS.includes(lang)) ? splitAtWord(en || (text ?? ''), form ?? toForm(word, lang)) : undefined

/** Whether the sentence can be shown in dictation, with a line in place of the word. English sentences have been checked for it. */
export const canHideWord = (example: WordExample, word: string) =>
  Boolean(example.en || splitExample(example, word)?.some(({ isWord }) => isWord))

export function useExample(word: Word) {
  const { id } = useWordSource(word)
  return useDictExample(id, word.name, word.notation)
}

/** A sentence with the word, under its translation. Words without an example show nothing. */
function Example({ word, words, showTrans, isWordHidden, onHide, onLook }: ExampleProps) {
  const { t } = useTranslation()
  const { translateFont } = useAtomValue(fontSizeConfigAtom)
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  const { id: sourceDictId } = useWordSource(word)
  const { exampleUrl, examplesLoaded, example } = useDictExample(sourceDictId, word.name, word.notation)
  const notesUrl = getNotesUrl(sourceDictId)

  // A low window, a large font or a long translation can leave no room for the sentence. It then stays out, before it covers what is below.
  const containerRef = useFadeOnChange<HTMLDivElement>(word)
  useLayoutEffect(() => {
    const fit = () => {
      const container = containerRef.current
      if (!container) return
      container.style.display = ''
      // The footer is the first to be pushed out of the window. WebKit does not update the scroll height of the page in time.
      const footer = document.querySelector('footer')
      if (footer && footer.getBoundingClientRect().bottom + window.scrollY > window.innerHeight) container.style.display = 'none'
    }
    fit()
    // The word above can also change its size, or come on show later.
    const observer = new ResizeObserver(fit)
    if (containerRef.current?.parentElement) observer.observe(containerRef.current.parentElement)
    window.addEventListener('resize', fit)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', fit)
    }
  }, [containerRef, word, example, showTrans, translateFont])

  // The place is kept while the examples load, and for the words of a mixed list, so that the word does not move.
  const hasExamples = exampleUrl || words.some((item) => getExampleUrl((item as Partial<PracticeWord>).dict ?? ''))
  const showSentence = Boolean(example && !(isWordHidden && !canHideWord(example, word.name)))

  if (!hasExamples && !notesUrl) return null

  return (
    <div
      ref={containerRef}
      className={`mx-auto w-2xl max-w-full ${hasExamples ? 'min-h-[4.75em]' : 'min-h-[1.75em]'}`}
      style={{ fontSize: Math.min(translateFont, MAX_FONT_SIZE) }}
    >
      {showSentence && example ? (
        <div data-testid="example" className={`group relative text-center ${isTextSelectable ? 'select-text' : ''}`}>
          <ExampleText
            example={example}
            word={word.name}
            notation={word.notation}
            dictId={sourceDictId}
            showTrans={showTrans}
            isWordHidden={isWordHidden}
            onLook={onLook}
          />
          <div className="absolute -top-0.5 -right-10 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            {/* Reaches over the gap, so that the pointer can get to the button. */}
            <span aria-hidden="true" className="absolute inset-y-0 -left-3 w-3" />
            <Tooltip content={t('example.hide')}>
              <button type="button" onClick={onHide} aria-label={t('example.hide')} className={ICON_BUTTON}>
                <IconEyeOff className="h-[18px] w-[18px]" />
              </button>
            </Tooltip>
          </div>
        </div>
      ) : (
        (!exampleUrl || examplesLoaded) &&
        notesUrl &&
        showTrans &&
        !isWordHidden && (
          <div className="text-center">
            <StudyNotesHint dictId={sourceDictId} word={word.name} notation={word.notation} onLook={onLook} />
          </div>
        )
      )}
    </div>
  )
}

type ExampleTextProps = {
  example: WordExample
  word: string
  notation?: string
  dictId?: string
  /** Show desktop hover/focus notes badge inline (disabled on phone and inside review cards). */
  inlineNotes?: boolean
  /** Optional mobile tap handler to open notes in a bottom sheet. */
  onOpenNotes?: () => void
  onLook?: (isLooking: boolean) => void
  /** A button right after the last word of the sentence. It reaches over the edge, so there must be room for it at the side. */
  action?: ReactNode
} & Pick<ExampleProps, 'showTrans' | 'isWordHidden'>

export function ExampleText({
  example,
  word,
  notation,
  dictId,
  showTrans,
  isWordHidden,
  inlineNotes = true,
  onOpenNotes,
  onLook,
  action,
}: ExampleTextProps) {
  const { t } = useTranslation()
  const plainText = !example.en ? example.ja || example.text : undefined
  if (isWordHidden && !canHideWord(example, word)) return null

  const hasNotesDict = Boolean(dictId && getNotesUrl(dictId))
  const textLang = example.ja ? 'ja' : example.lang && example.lang !== 'code' ? example.lang : undefined
  const isCodeExample = !example.ja && example.lang === 'code'
  // It takes no room, or it could go to a line of its own.
  const button = action && <span className="-mr-8 inline-block align-middle phone:-mr-11">{action}</span>

  return (
    <>
      {plainText ? (
        <p
          key={plainText}
          lang={textLang}
          translate="no"
          className={`leading-normal text-secondary-foreground ${
            isCodeExample ? 'font-mono text-[calc(16em/18)] phone:text-[0.92em]' : 'text-[calc(17em/18)] phone:text-[1em]'
          }`}
        >
          <Sentence example={example} word={word} isWordHidden={isWordHidden} />
          {button}
        </p>
      ) : (
        /* The translator of a browser puts its own elements in place of the text. React then fails to change a part of the sentence, so another sentence is another element. */
        <p
          key={example.en}
          lang="en"
          translate="no"
          className="text-[calc(17em/18)] leading-normal text-secondary-foreground phone:text-[1em]"
        >
          <Sentence example={example} word={word} isWordHidden={isWordHidden} />
          {button}
        </p>
      )}
      <p className="mt-0.5 text-[calc(14em/18)] leading-normal text-muted-foreground phone:text-[0.867em]">
        {showTrans && <span className="mr-2.5">{example.zh}</span>}
        <Source example={example} />
        {inlineNotes && showTrans && !isWordHidden && hasNotesDict && dictId && (
          <StudyNotesHint dictId={dictId} word={word} notation={notation} onLook={onLook} />
        )}
        {!inlineNotes && onOpenNotes && showTrans && !isWordHidden && hasNotesDict && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenNotes()
            }}
            className={`-my-3 ml-1 inline-flex min-h-11 items-center rounded-md px-1.5 align-middle text-xs whitespace-nowrap text-brand active:bg-brand-soft ${FOCUS_RING}`}
          >
            {t('example.notes')}
          </button>
        )}
      </p>
    </>
  )
}

function Sentence({ example, word, isWordHidden }: { example: WordExample; word: string; isWordHidden: boolean }) {
  const parts = splitExample(example, word)
  if (!parts) return <>{example.ja || example.text}</>
  return (
    <>
      {parts.map(({ text, isWord }, index) => {
        if (!isWord) return text
        if (isWordHidden)
          return (
            <span key={index} className={`mx-0.5 inline-block border-b border-current ${text.includes(' ') ? 'w-[5.5em]' : 'w-[4em]'}`} />
          )
        return (
          <strong key={index} className="font-semibold text-foreground">
            {text}
          </strong>
        )
      })}
    </>
  )
}

function Source({ example: { tatoeba, krdict } }: { example: WordExample }) {
  const { t } = useTranslation()
  return (
    <Tooltip
      content={
        tatoeba
          ? t(tatoeba.edited ? 'example.tatoebaEdited' : 'example.tatoeba', { author: tatoeba.author, zhAuthor: tatoeba.zhAuthor })
          : krdict
            ? t(krdict.edited ? 'example.krdictEdited' : 'example.krdict')
            : t('example.aiDetail')
      }
      placement="bottom"
      className="inline-block text-xs whitespace-nowrap phone:text-[12px]!"
    >
      {tatoeba ? (
        <a href={`https://tatoeba.org/zh-cn/sentences/show/${tatoeba.id}`} target="_blank" rel="noreferrer" className={TEXT_LINK}>
          {`Tatoeba · ${tatoeba.author}`}
        </a>
      ) : krdict ? (
        <a
          href={`https://krdict.korean.go.kr/kor/dicSearch/SearchView?ParaWordNo=${krdict.id}`}
          target="_blank"
          rel="noreferrer"
          className={TEXT_LINK}
        >
          {t(krdict.edited ? 'example.krdictNameEdited' : 'example.krdictName')}
        </a>
      ) : (
        <span>{t('example.ai')}</span>
      )}
    </Tooltip>
  )
}

const TIP_LABELS = { spell: 'example.tipSpell', diff: 'example.tipDiff', split: 'example.tipSplit', use: 'example.tipUse' } as const

/** The tip on a word, after a label that says what kind of help it is. */
export function StudyTip({ note, className = '' }: { note: WordNote; className?: string }) {
  const { t } = useTranslation()
  if (!note.m) return null
  return (
    <span className={`flex items-baseline gap-2 ${className}`}>
      {note.k && TIP_LABELS[note.k] && <span className="shrink-0 text-xs font-medium text-brand">{t(TIP_LABELS[note.k])}</span>}
      <span>{note.m}</span>
    </span>
  )
}

/** What there is to say about a word: one collocation in a line, and the tip under them. */
function StudyNotes({ note }: { note: WordNote }) {
  const { t } = useTranslation()
  const collocations = note.c ?? []
  return (
    <div className="text-left text-sm leading-relaxed text-secondary-foreground phone:text-[15px]">
      {collocations.length > 0 && (
        <ul className="space-y-1">
          {collocations.map(([expression, meaning]) => (
            <li key={expression} className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-medium text-foreground">{expression}</span>
              <span className="text-muted-foreground">{meaning}</span>
            </li>
          ))}
        </ul>
      )}
      <StudyTip note={note} className={collocations.length > 0 ? 'mt-3' : ''} />
      <p className="mt-2.5 text-xs text-faint-foreground phone:text-[13px]">{t('example.notesAi')}</p>
    </div>
  )
}

/** The way to the notes on a computer: the key to hold. The pointer on it does the same. */
function StudyNotesHint({
  dictId,
  word,
  notation,
  onLook,
}: {
  dictId: string
  word: string
  notation?: string
  onLook?: (isLooking: boolean) => void
}) {
  const { t } = useTranslation()
  const { peek } = useAtomValue(hotkeyConfigAtom)
  const { notesLoaded, note } = useDictNote(dictId, word, notation, false)
  if (notesLoaded && !note) return null
  return (
    <span
      className="-my-1 ml-2 inline-flex cursor-default items-center gap-1.5 rounded-md px-1 py-0.5 align-middle text-xs whitespace-nowrap transition-colors hover:text-foreground phone:hidden"
      onMouseEnter={() => onLook?.(true)}
      onMouseLeave={() => onLook?.(false)}
      // Without a key of its own, it can still be reached with the keyboard.
      tabIndex={peek ? undefined : 0}
      onFocus={peek ? undefined : () => onLook?.(true)}
      onBlur={peek ? undefined : () => onLook?.(false)}
    >
      {peek && <Kbd>{formatHotkey(peek)}</Kbd>}
      <span>{t('example.notes')}</span>
    </span>
  )
}

/** What the user sees while the key is held: the collocations beside each other, and the tip. Nothing on the page moves for it. */
export function StudyNotesPeek({ word, isOpen }: { word: Word; isOpen: boolean }) {
  const { t } = useTranslation()
  const { id } = useWordSource(word)
  const { note } = useDictNote(id, word.name, word.notation, isOpen)
  // In a low window, it goes up as far as it has to, over the sentence.
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    element.style.marginTop = ''
    const overflow = element.getBoundingClientRect().bottom + 8 - window.innerHeight
    if (overflow > 0) element.style.marginTop = `${-overflow}px`
    // What it would cut through, or nearly touch, goes out of sight as a whole until it is gone.
    const bottom = element.getBoundingClientRect().bottom + 8
    const covered = Array.from(document.querySelectorAll<HTMLElement>('[data-below-word]')).filter(
      (row) => row.getBoundingClientRect().top < bottom,
    )
    covered.forEach((row) => (row.style.visibility = 'hidden'))
    return () => covered.forEach((row) => (row.style.visibility = ''))
  }, [isOpen, note])
  if (!isOpen || !note) return null
  return (
    <div ref={ref} data-testid="notes" className="pointer-events-none absolute inset-x-0 top-full z-20 flex justify-center pt-3">
      <div className="w-max max-w-2xl shrink-0 animate-in rounded-xl bg-muted px-6 py-4 duration-150 fade-in motion-safe:slide-in-from-top-1 dark:bg-gray-800">
        {note.c && (
          <ul className="flex gap-x-9">
            {note.c.map(([expression, meaning]) => (
              <li key={expression} className="min-w-0">
                <p className="text-[15px] font-medium text-foreground">{expression}</p>
                <p className="mt-0.5 text-[13px] text-muted-foreground">{meaning}</p>
              </li>
            ))}
          </ul>
        )}
        <div className={`flex items-baseline justify-between gap-8 text-[13px] text-secondary-foreground ${note.c ? 'mt-3' : ''}`}>
          <StudyTip note={note} />
          <span className="ml-auto shrink-0 text-xs text-faint-foreground">{t('example.ai')}</span>
        </div>
      </div>
    </div>
  )
}

/** For a word that was missed: the first collocation, and the tip. It can stand in a button, so it is made of nothing but `span`. */
export function MissedWordNote({ word, className = '' }: { word: Word; className?: string }) {
  const { id } = useWordSource(word)
  const { note } = useDictNote(id, word.name, word.notation, true)
  if (!note) return null
  const collocation = note.c?.[0]
  return (
    <span data-note className={`block text-secondary-foreground ${className}`}>
      {collocation && (
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-medium text-foreground">{collocation[0]}</span>
          <span className="text-muted-foreground">{collocation[1]}</span>
        </span>
      )}
      <StudyTip note={note} className={collocation ? 'mt-1' : ''} />
    </span>
  )
}

/** Says where the notes in the `group` around it come from, when there are any. */
export function MissedWordNotesSource({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  return <p className={`hidden text-xs text-muted-foreground group-has-data-note:block ${className}`}>{t('example.notesAi')}</p>
}

type StudyNotesCardProps = { example?: WordExample; note?: WordNote; word: string; action?: ReactNode }

/** The example and the notes in a dialog, or only the notes in a sheet of a phone. */
export function StudyNotesCard({ example, note, word, action }: StudyNotesCardProps) {
  const hasNote = Boolean((note?.c && note.c.length > 0) || note?.m)
  if (!example && !hasNote) return null

  return (
    <div className="mt-4 w-full rounded-lg bg-muted px-4 py-3 text-sm">
      {example && (
        <div className={`text-center phone:text-left ${action ? 'px-4 phone:pr-7 phone:pl-0' : ''}`}>
          <ExampleText example={example} word={word} showTrans isWordHidden={false} inlineNotes={false} action={action} />
        </div>
      )}
      {note && hasNote && (
        <div className={example ? 'mt-3 border-t border-border pt-3' : ''}>
          <StudyNotes note={note} />
        </div>
      )}
    </div>
  )
}

export default memo(Example)
