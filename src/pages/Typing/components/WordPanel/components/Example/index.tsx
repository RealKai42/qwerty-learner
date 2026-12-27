import Tooltip from '@/components/Tooltip'
import { useWordSource } from '@/components/WordBookButton'
import { useFadeOnChange } from '@/components/ui/motion'
import { ICON_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import { fontSizeConfigAtom, isTextSelectableAtom } from '@/store'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { Word, WordExample } from '@/typings'
import { splitAtWord } from '@/utils/exampleWord'
import { examplesFetcher, getExampleUrl } from '@/utils/wordListFetcher'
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

export function useDictExample(dictId: string | undefined, wordName: string | undefined) {
  const exampleUrl = dictId ? getExampleUrl(dictId) : undefined
  const { data: examples } = useSWR(exampleUrl ?? null, examplesFetcher, { revalidateOnFocus: false })
  return { exampleUrl, example: exampleUrl && wordName ? examples?.[wordName] : undefined }
}

export function useExample(word: Word) {
  return useDictExample(useWordSource(word).id, word.name)
}

/** A sentence with the word, under its translation. Words without an example show nothing. */
function Example({ word, words, showTrans, isWordHidden, onHide }: ExampleProps) {
  const { t } = useTranslation()
  const { translateFont } = useAtomValue(fontSizeConfigAtom)
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  const { exampleUrl, example } = useExample(word)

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
  if (!hasExamples) return null

  const showSentence = example && !(isWordHidden && example.ja && !example.en)

  return (
    <div
      ref={containerRef}
      className="mx-auto min-h-[4.75em] w-[42rem] max-w-full"
      style={{ fontSize: Math.min(translateFont, MAX_FONT_SIZE) }}
    >
      {showSentence && (
        <div data-testid="example" className={`group relative text-center ${isTextSelectable ? 'select-text' : ''}`}>
          <ExampleText example={example} word={word.name} showTrans={showTrans} isWordHidden={isWordHidden} />
          <div className="absolute -right-10 -top-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {/* Reaches over the gap, so that the pointer can get to the button. */}
            <span aria-hidden="true" className="absolute inset-y-0 -left-3 w-3" />
            <button type="button" onClick={onHide} aria-label={t('example.hide')} title={t('example.hide')} className={ICON_BUTTON}>
              <IconEyeOff className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

type ExampleTextProps = { example: WordExample; word: string; inlineNotes?: boolean } & Pick<ExampleProps, 'showTrans' | 'isWordHidden'>

export function ExampleText({ example, word, showTrans, isWordHidden, inlineNotes = true }: ExampleTextProps) {
  const hasNotes = Boolean((example.collocations && example.collocations.length > 0) || example.note)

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
        {inlineNotes && showTrans && !isWordHidden && hasNotes && <StudyNotesBadge example={example} />}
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
        if (isWordHidden) return <span key={index} className="mx-0.5 inline-block w-[4em] border-b border-current" />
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

/** Hover/focus popover pill on the source line showing collocations & memory tip without changing example height. */
function StudyNotesBadge({ example }: { example: WordExample }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  return (
    <span
      tabIndex={0}
      className="relative ml-2 inline-block cursor-default whitespace-nowrap text-xs text-indigo-500/80 transition-colors hover:text-indigo-600 focus:outline-none phone:!text-[12px] dark:text-indigo-400/80 dark:hover:text-indigo-300"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span className="rounded px-1 py-0.5 hover:bg-indigo-50 dark:hover:bg-indigo-950/60">{t('example.notes')}</span>
      {open && (
        <span className="pointer-events-none absolute left-1/2 top-full z-30 w-72 -translate-x-1/2 pt-2 text-left">
          <span className="block rounded-xl border border-gray-200/80 bg-white/95 p-3 text-xs leading-relaxed text-gray-700 shadow-lg backdrop-blur-sm dark:border-gray-700 dark:bg-gray-800/95 dark:text-gray-200">
            {example.collocations && example.collocations.length > 0 && (
              <span className="block space-y-1">
                <span className="block text-[11px] font-medium text-gray-400 dark:text-gray-400">{t('example.collocations')}</span>
                {example.collocations.map(([expr, zh], idx) => (
                  <span key={idx} className="block whitespace-normal">
                    <span className="font-medium text-indigo-600 dark:text-indigo-300">{expr}</span>
                    {' · '}
                    {zh}
                  </span>
                ))}
              </span>
            )}
            {example.note && (
              <span
                className={`block whitespace-normal text-amber-700 dark:text-amber-300/90 ${
                  example.collocations && example.collocations.length > 0 ? 'mt-2 border-t border-gray-100 pt-2 dark:border-gray-700' : ''
                }`}
              >
                {example.note}
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  )
}

/** Expanded study card for review dialogs (ErrorBook / WordBook). */
export function StudyNotesCard({ example, word }: { example: WordExample; word: string }) {
  const { t } = useTranslation()
  return (
    <div className="mt-4 w-full rounded-xl bg-gray-50/90 px-4 py-3 text-center text-sm phone:text-left dark:bg-gray-800/60">
      <ExampleText example={example} word={word} showTrans isWordHidden={false} inlineNotes={false} />
      {example.collocations && example.collocations.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 phone:justify-start">
          {example.collocations.map(([expr, zh], idx) => (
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
      {example.note && (
        <p className="mt-2 text-xs leading-relaxed text-amber-700/90 dark:text-amber-300/80">
          <span className="mr-1 font-medium">{t('example.memoryTip')}：</span>
          {example.note}
        </p>
      )}
    </div>
  )
}

export default memo(Example)
