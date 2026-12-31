import { ExampleText, StudyNotesCard, canHideWord, useDictExample, useDictNote } from '../components/WordPanel/components/Example'
import { useWordSource } from '@/components/WordBookButton'
import WrittenWord from '@/components/WrittenWord'
import { SheetBody, SheetHeader } from '@/components/phone/Sheet'
import SheetFrame from '@/components/phone/SheetFrame'
import { FOCUS_RING } from '@/components/ui/styles'
import { currentDictInfoAtom, fontSizeConfigAtom, isShowExampleAtom } from '@/store'
import type { Word } from '@/typings'
import { getMeaning } from '@/utils/examAnswers'
import { getNotesUrl } from '@/utils/wordListFetcher'
import { useAtomValue } from 'jotai'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type WordDetailsProps = {
  word: Word
  isDictation: boolean
  isListening: boolean
  isTransVisible: boolean
  /** What is read for the answer of a listening test would give it away. */
  isAnswerHidden: boolean
  /** The size that the user has set, for a usual size of 1. */
  scale: number
}

/** The meaning, and the example as long as there is room for all of it. */
function WordDetails({ word, isDictation, isListening, isTransVisible, isAnswerHidden, scale }: WordDetailsProps) {
  const { t } = useTranslation()
  const { language } = useAtomValue(currentDictInfoAtom)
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

  const showExample = Boolean(isShowExample && !isListening && example && !(isDictation && !canHideWord(example, word.name)))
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
  }, [word, example, showExample, showStandaloneNotes, isShowExample, translateFont, isDictation, isTransVisible])

  return (
    <>
      <div ref={boxRef} className="flex min-h-14 flex-1 flex-col px-column low:min-h-8 tight:min-h-0">
        <div
          ref={meaningRef}
          onScroll={update}
          style={{ fontSize: 17 * scale }}
          className={`min-h-0 overflow-y-auto overscroll-contain pt-1 pb-2.5 leading-snug text-balance text-foreground low:pb-1.5 tight:pt-0 tight:pb-0 ${
            hasMore ? 'mask-[linear-gradient(#000_calc(100%-34px),transparent)]' : ''
          }`}
        >
          {isTransVisible ? getMeaning(word, language, isAnswerHidden) : '\u00a0'}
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
                className={`-ml-1.5 inline-flex min-h-11 items-center rounded-md px-1.5 text-xs whitespace-nowrap text-brand active:bg-brand-soft ${FOCUS_RING}`}
              >
                {t('example.notes')}
              </button>
            </div>
          )
        )}
      </div>
      <SheetFrame isOpen={isNotesOpen} onClose={() => setIsNotesOpen(false)}>
        <SheetHeader
          title={<WrittenWord name={word.name} notation={word.notation} language={language} />}
          onClose={() => setIsNotesOpen(false)}
        />
        <SheetBody>
          {note ? (
            <StudyNotesCard example={example} note={note} word={word.name} />
          ) : notesLoaded ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('example.notesEmpty')}</p>
          ) : null}
        </SheetBody>
      </SheetFrame>
    </>
  )
}

export default memo(WordDetails)
