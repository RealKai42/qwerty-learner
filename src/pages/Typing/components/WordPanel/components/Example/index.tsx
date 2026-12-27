import Tooltip from '@/components/Tooltip'
import { useWordSource } from '@/components/WordBookButton'
import { useFadeOnChange } from '@/components/ui/motion'
import { ICON_BUTTON, TEXT_LINK } from '@/components/ui/styles'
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
  const example = exampleUrl && wordName && key ? examples?.[key] ?? examples?.[wordName] : undefined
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
  const note = notes && wordName && key ? notes[key] ?? notes[wordName] : undefined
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
      className={`mx-auto w-[42rem] max-w-full ${hasExamples ? 'min-h-[4.75em]' : 'min-h-[1.75em]'}`}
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
          <div className="absolute -right-10 -top-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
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
        <p
          key={example.ja}
          lang="ja"
          translate="no"
          className="text-[0.95em] leading-normal text-gray-600 phone:text-[1em] dark:text-gray-300"
        >
          {example.ja}
        </p>
      ) : (
        /* The translator of a browser puts its own elements in place of the text. React then fails to change a part of the sentence, so another sentence is another element. */
        <p
          key={example.en}
          lang="en"
          translate="no"
          className="text-[0.95em] leading-normal text-gray-600 phone:text-[1em] dark:text-gray-300"
        >
          <Sentence example={example} word={word} isWordHidden={isWordHidden} />
        </p>
      )}
      <p className="mt-0.5 text-[0.8em] leading-normal text-gray-500 phone:text-[0.867em] dark:text-gray-400">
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
            className="-my-3 ml-1 inline-flex min-h-[44px] items-center whitespace-nowrap rounded px-1.5 align-middle text-xs text-indigo-500 active:bg-indigo-50 dark:text-indigo-400 dark:active:bg-indigo-950/60"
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
          <strong key={index} className="font-semibold text-gray-900 dark:text-white">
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
      className="inline-block whitespace-nowrap text-xs phone:!text-[12px]"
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

/** Hover/focus popover pill on desktop that lazily loads /notes/ on demand and labels content as AI-generated. */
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
      className="relative ml-2 inline-block cursor-default whitespace-nowrap text-xs text-indigo-500/80 transition-colors hover:text-indigo-600 focus:outline-none phone:hidden dark:text-indigo-400/80 dark:hover:text-indigo-300"
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
      onFocus={show}
      onBlur={() => setOpen(false)}
    >
      <span className="rounded px-1 py-0.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/60">{t('example.notes')}</span>
      {open && note && (
        <span className="pointer-events-none absolute left-1/2 top-full z-30 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 pt-2 text-left">
          <span className="block rounded-xl border border-gray-200/80 bg-white/95 p-3 text-xs leading-relaxed text-gray-700 shadow-lg backdrop-blur-sm dark:border-gray-700 dark:bg-gray-800/95 dark:text-gray-200">
            {note?.c && note.c.length > 0 && (
              <span className="block space-y-1">
                <span className="block text-[11px] font-medium text-gray-400 dark:text-gray-400">{t('example.collocations')}</span>
                {note.c.map(([expr, zh], idx) => (
                  <span key={idx} className="block whitespace-normal">
                    <span className="font-medium text-indigo-600 dark:text-indigo-300">{expr}</span>
                    {' · '}
                    {zh}
                  </span>
                ))}
              </span>
            )}
            {note?.m && (
              <span
                className={`block whitespace-normal text-amber-700 dark:text-amber-300/90 ${
                  note.c && note.c.length > 0 ? 'mt-2 border-t border-gray-100 pt-2 dark:border-gray-700' : ''
                }`}
              >
                {note.m}
              </span>
            )}
            {note && (
              <span className="mt-2 block border-t border-gray-100 pt-1.5 text-[11px] text-gray-400 dark:border-gray-700 dark:text-gray-500">
                {t('example.notesAi')}
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  )
}

/** Expanded study card for review dialogs (ErrorBook) and mobile bottom sheets. */
export function StudyNotesCard({ example, note, word }: { example?: WordExample; note?: WordNote; word: string }) {
  const { t } = useTranslation()
  const hasNote = Boolean((note?.c && note.c.length > 0) || note?.m)
  if (!example && !hasNote) return null

  return (
    <div className="mt-4 w-full rounded-xl bg-gray-50/90 px-4 py-3 text-center text-sm phone:text-left dark:bg-gray-800/60">
      {example && <ExampleText example={example} word={word} showTrans isWordHidden={false} inlineNotes={false} />}
      {hasNote && (
        <div className={example ? 'mt-3 border-t border-gray-200/70 pt-2.5 dark:border-gray-700/70' : ''}>
          {note?.c && note.c.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 phone:justify-start">
              {note.c.map(([expr, zh], idx) => (
                <span
                  key={idx}
                  className="rounded-md bg-white px-2 py-0.5 text-xs text-gray-600 shadow-sm ring-1 ring-gray-200/70 dark:bg-gray-900/60 dark:text-gray-300 dark:ring-gray-700"
                >
                  <span className="font-medium text-indigo-600 dark:text-indigo-300">{expr}</span>
                  {' · '}
                  {zh}
                </span>
              ))}
            </div>
          )}
          {note?.m && (
            <p className="mt-2 text-xs leading-relaxed text-amber-700/90 dark:text-amber-300/80">
              <span className="mr-1 font-medium">{t('example.memoryTip')}：</span>
              {note.m}
            </p>
          )}
          <p className="mt-2 text-[11px] text-gray-400 dark:text-gray-500">{t('example.notesAi')}</p>
        </div>
      )}
    </div>
  )
}

export default memo(Example)
