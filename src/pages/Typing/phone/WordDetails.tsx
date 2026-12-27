import { ExampleText, StudyNotesCard, useDictExample, useDictNote } from '../components/WordPanel/components/Example'
import { useWordSource } from '@/components/WordBookButton'
import { SheetBody, SheetHeader } from '@/components/phone/Sheet'
import SheetFrame from '@/components/phone/SheetFrame'
import { fontSizeConfigAtom, isShowExampleAtom } from '@/store'
import type { Word } from '@/typings'
import { getNotesUrl } from '@/utils/wordListFetcher'
import { useAtomValue } from 'jotai'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type WordDetailsProps = {
  word: Word
  isDictation: boolean
  isTransVisible: boolean
  /** The size that the user has set, for a usual size of 1. */
  scale: number
}

/** The meaning, and the example as long as there is room for all of it. */
function WordDetails({ word, isDictation, isTransVisible, scale }: WordDetailsProps) {
  const { t } = useTranslation()
  const isShowExample = useAtomValue(isShowExampleAtom)
  const { translateFont } = useAtomValue(fontSizeConfigAtom)
  const { id: sourceDictId } = useWordSource(word)
  const { exampleUrl, examplesLoaded, example } = useDictExample(sourceDictId, word.name, word.notation)
  const notesUrl = getNotesUrl(sourceDictId)
  const [isNotesOpen, setIsNotesOpen] = useState(false)
  const { note, notesLoaded } = useDictNote(sourceDictId, word.name, word.notation, isNotesOpen)

  const boxRef = useRef<HTMLDivElement>(null)
  const meaningRef = useRef<HTMLDivElement>(null)
  const exampleRef = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)

  useEffect(() => {
    setIsNotesOpen(false)
  }, [word.name, word.notation])

  const showExample = Boolean(isShowExample && example && !(isDictation && example.ja && !example.en))
  const canOpenNotes = Boolean(notesUrl && !(notesLoaded && !note))
  const showStandaloneNotes = Boolean(
    !showExample && isShowExample && (!exampleUrl || examplesLoaded) && canOpenNotes && isTransVisible && !isDictation,
  )

  const update = () => {
    const meaning = meaningRef.current
    if (meaning) setHasMore(meaning.scrollHeight - meaning.scrollTop - meaning.clientHeight > 4)
  }
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const fit = () => {
      const exampleEl = exampleRef.current
      if (exampleEl) {
        exampleEl.style.display = ''
        const hasRoom = (meaningRef.current?.scrollHeight ?? 0) + exampleEl.offsetHeight <= box.clientHeight
        exampleEl.style.display = hasRoom ? '' : 'none'
      }
      update()
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [word, example, showExample, isShowExample, translateFont, isDictation, isTransVisible])

  return (
    <>
      <div ref={boxRef} className="flex min-h-[3.5rem] flex-1 flex-col px-column low:min-h-[2rem] tight:min-h-0">
        <div
          ref={meaningRef}
          onScroll={update}
          style={{ fontSize: 17 * scale }}
          className={`min-h-0 overflow-y-auto overscroll-contain pb-2.5 pt-1 leading-snug text-gray-900 [text-wrap:balance] low:pb-1.5 tight:pb-0 tight:pt-0 dark:text-gray-100 ${
            hasMore ? '[mask-image:linear-gradient(#000_calc(100%-34px),transparent)]' : ''
          }`}
        >
          {isTransVisible ? word.trans.join('；') : '\u00a0'}
        </div>
        {showExample && example ? (
          <div ref={exampleRef} data-testid="example" className="shrink-0" style={{ fontSize: 15 * scale }}>
            <ExampleText
              example={example}
              word={word.name}
              notation={word.notation}
              dictId={sourceDictId}
              showTrans={isTransVisible}
              isWordHidden={isDictation}
              inlineNotes={false}
              onOpenNotes={canOpenNotes ? () => setIsNotesOpen(true) : undefined}
            />
          </div>
        ) : (
          showStandaloneNotes && (
            <div ref={exampleRef} className="shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsNotesOpen(true)
                }}
                className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded px-3 text-xs text-indigo-500 active:bg-indigo-50 dark:text-indigo-400 dark:active:bg-indigo-950/60"
              >
                {t('example.notes')}
              </button>
            </div>
          )
        )}
      </div>
      <SheetFrame isOpen={isNotesOpen} onClose={() => setIsNotesOpen(false)}>
        <SheetHeader title={word.notation || word.name} onClose={() => setIsNotesOpen(false)} />
        <SheetBody>
          {note ? (
            <StudyNotesCard note={note} word={word.name} />
          ) : notesLoaded ? (
            <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">{t('example.notesEmpty')}</p>
          ) : null}
        </SheetBody>
      </SheetFrame>
    </>
  )
}

export default memo(WordDetails)
