import Tooltip from '@/components/Tooltip'
import { useWordSource } from '@/components/WordBookButton'
import { useFadeOnChange } from '@/components/ui/motion'
import { FOCUS_RING, ICON_BUTTON, PANEL, TEXT_LINK } from '@/components/ui/styles'
import { fontSizeConfigAtom, isTextSelectableAtom } from '@/store'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { Word, WordExample, WordNote } from '@/typings'
import { splitAtWord } from '@/utils/exampleWord'
import { examplesFetcher, getExampleUrl, getNotesUrl, getWordLookupKey, notesFetcher } from '@/utils/wordListFetcher'
import { useAtomValue } from 'jotai'
import { memo, useLayoutEffect, useState } from 'react'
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

export function useExample(word: Word) {
  const { id } = useWordSource(word)
  return useDictExample(id, word.name, word.notation)
}

/** A sentence with the word, under its translation. Words without an example show nothing. */
function Example({ word, words, showTrans, isWordHidden, onHide }: ExampleProps) {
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
  const showSentence = Boolean(example && !(isWordHidden && example.ja && !example.en))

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
          />
          <div className="absolute -top-0.5 -right-10 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
            {/* Reaches over the gap, so that the pointer can get to the button. */}
            <span aria-hidden="true" className="absolute inset-y-0 -left-3 w-3" />
            <button type="button" onClick={onHide} aria-label={t('example.hide')} title={t('example.hide')} className={ICON_BUTTON}>
              <IconEyeOff className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      ) : (
        (!exampleUrl || examplesLoaded) &&
        notesUrl &&
        showTrans &&
        !isWordHidden && (
          <div className="text-center">
            <StudyNotesBadge dictId={sourceDictId} word={word.name} notation={word.notation} />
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
}: ExampleTextProps) {
  const { t } = useTranslation()
  // In dictation, Japanese sentences contain the kanji/kana answer directly and cannot be masked by Latin word splitting.
  if (isWordHidden && example.ja && !example.en) return null

  const hasNotesDict = Boolean(dictId && getNotesUrl(dictId))

  return (
    <>
      {example.ja && !example.en ? (
        <p key={example.ja} lang="ja" translate="no" className="text-[0.95em] leading-normal text-secondary-foreground phone:text-[1em]">
          {example.ja}
        </p>
      ) : (
        /* The translator of a browser puts its own elements in place of the text. React then fails to change a part of the sentence, so another sentence is another element. */
        <p key={example.en} lang="en" translate="no" className="text-[0.95em] leading-normal text-secondary-foreground phone:text-[1em]">
          <Sentence example={example} word={word} isWordHidden={isWordHidden} />
        </p>
      )}
      <p className="mt-0.5 text-[0.8em] leading-normal text-muted-foreground phone:text-[0.867em]">
        {showTrans && <span className="mr-2.5">{example.zh}</span>}
        <Source example={example} />
        {inlineNotes && showTrans && !isWordHidden && hasNotesDict && dictId && (
          <StudyNotesBadge dictId={dictId} word={word} notation={notation} />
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
  const form = example.form ?? word.toLowerCase()
  return (
    <>
      {splitAtWord(example.en, form).map(({ text, isWord }, index) => {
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

function Source({ example: { tatoeba } }: { example: WordExample }) {
  const { t } = useTranslation()
  return (
    <Tooltip
      content={
        tatoeba
          ? t(tatoeba.edited ? 'example.tatoebaEdited' : 'example.tatoeba', { author: tatoeba.author, zhAuthor: tatoeba.zhAuthor })
          : t('example.aiDetail')
      }
      placement="bottom"
      className="inline-block text-xs whitespace-nowrap phone:text-[12px]!"
    >
      {tatoeba ? (
        <a href={`https://tatoeba.org/zh-cn/sentences/show/${tatoeba.id}`} target="_blank" rel="noreferrer" className={TEXT_LINK}>
          {`Tatoeba · ${tatoeba.author}`}
        </a>
      ) : (
        <span>{t('example.ai')}</span>
      )}
    </Tooltip>
  )
}

/** What there is to say about a word. It can stand in a line of text, so it is made of nothing but `span`. */
function StudyNotes({ note }: { note: WordNote }) {
  const { t } = useTranslation()
  const collocations = note.c ?? []
  return (
    <span className="block text-left text-[13px] leading-relaxed whitespace-normal text-secondary-foreground phone:text-[15px]">
      {collocations.length > 0 && (
        <>
          <span className="block text-xs text-muted-foreground phone:text-[13px]">{t('example.collocations')}</span>
          {collocations.map(([expression, meaning], index) => (
            <span key={index} className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium text-foreground">{expression}</span>
              <span>{meaning}</span>
            </span>
          ))}
        </>
      )}
      {note.m && (
        <span className={`block ${collocations.length > 0 ? 'mt-2.5 border-t border-border pt-2.5' : ''}`}>
          <span className="block text-xs text-muted-foreground phone:text-[13px]">{t('example.memoryTip')}</span>
          <span className="mt-1 block">{note.m}</span>
        </span>
      )}
      <span className="mt-2.5 block text-xs text-faint-foreground phone:text-[13px]">{t('example.notesAi')}</span>
    </span>
  )
}

/** On a computer, the notes come out under the pointer. They are only loaded then. */
function StudyNotesBadge({ dictId, word, notation }: { dictId: string; word: string; notation?: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [requested, setRequested] = useState(false)
  const { notesLoaded, note } = useDictNote(dictId, word, notation, requested)

  // Once the dictionary's notes have been loaded, hide the pill cleanly for words that have no note.
  if (notesLoaded && !note) return null

  const show = () => {
    setRequested(true)
    setOpen(true)
  }

  return (
    <span
      tabIndex={0}
      className={`relative ml-2 inline-block cursor-default rounded-md text-xs whitespace-nowrap text-brand phone:hidden ${FOCUS_RING}`}
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
      onFocus={show}
      onBlur={() => setOpen(false)}
    >
      <span className="rounded-md px-1.5 py-0.5 transition-colors hover:bg-brand-soft">{t('example.notes')}</span>
      {open && note && (
        <span className="pointer-events-none absolute top-full left-1/2 z-30 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 pt-2">
          <span className={`block animate-in px-3.5 py-3 duration-150 fade-in motion-safe:slide-in-from-top-1 ${PANEL}`}>
            <StudyNotes note={note} />
          </span>
        </span>
      )}
    </span>
  )
}

/** The example and the notes in a dialog, or only the notes in a sheet of a phone. */
export function StudyNotesCard({ example, note, word }: { example?: WordExample; note?: WordNote; word: string }) {
  const hasNote = Boolean((note?.c && note.c.length > 0) || note?.m)
  if (!example && !hasNote) return null

  return (
    <div className="mt-4 w-full rounded-lg bg-muted px-4 py-3 text-sm">
      {example && (
        <div className="text-center phone:text-left">
          <ExampleText example={example} word={word} showTrans isWordHidden={false} inlineNotes={false} />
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
