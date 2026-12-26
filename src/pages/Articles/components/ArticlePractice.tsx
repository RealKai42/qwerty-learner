import type { LineDraft, LineResult } from '../../Sentence/SentenceTyper'
import { HIDDEN, SentenceTyper } from '../../Sentence/SentenceTyper'
import AwayButton from '../../Sentence/components/AwayButton'
import TotalsRow from '../../Sentence/components/TotalsRow'
import { getTroubleWords } from '../../Sentence/session'
import { getTotals } from '../../Sentence/totals'
import { usePracticeKeys } from '../../Sentence/usePracticeKeys'
import type { ReadAloud } from '../../Sentence/useReadAloud'
import { createVoiceEvents, usePreloadedWords } from '../../Sentence/voiceEvents'
import type { Article, Results } from '../article'
import { toRecord } from '../article'
import { findPart } from '../parts'
import ArticleDots from './ArticleDots'
import ArticleFlow, { GoOnKey } from './ArticleFlow'
import useKeySound from '@/hooks/useKeySounds'
import { articleConfigAtom } from '@/store/articleAtom'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import type { SentenceMode } from '@/utils/db/sentences'
import { tabStorage } from '@/utils/tabStorage'
import { useAtomValue } from 'jotai'
import type { MutableRefObject } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Two quick presses of Enter open the article. The second one must not leave out a sentence. In milliseconds. */
const MIN_TIME_TO_SKIP = 500
const MAX_TROUBLE_WORDS = 3

const DRAFT_KEY = 'articleSentence'
/** The mistakes in the current sentence. Each tab has its own. */
type SavedDraft = { round: string; line: number; draft: LineDraft }

type ArticlePracticeProps = {
  article: Article
  /** The sentences to type, by their place in the article. */
  indexes: number[]
  startIndex: number
  mode: SentenceMode
  round: string
  results: Results
  getBlanks: (index: number) => string[]
  /** Set when only some sentences are typed. */
  label?: string
  readAloud: ReadAloud
  /** Where the header puts its wish to see another sentence. */
  goToRef: MutableRefObject<((index: number) => void) | undefined>
  onEnterLine: (index: number) => void
  onLineTyped: (index: number, result: Omit<LineResult, 'words'>) => void
  onFinish: () => void
}

/** Types an article, or some sentences of it. Another round or way to type needs a new key. */
export default function ArticlePractice(props: ArticlePracticeProps) {
  const { article, indexes, startIndex, mode, round, results, getBlanks, label, readAloud, goToRef } = props
  const { t } = useTranslation()
  const [playKeySound, playWrongSound, playCorrectSound] = useKeySound()
  const config = useAtomValue(sentenceConfigAtom)
  const { isTranslationShown } = useAtomValue(articleConfigAtom)
  const [current, setCurrent] = useState(() => Math.max(0, indexes.indexOf(startIndex)))
  const [typed, setTyped] = useState<ReadonlySet<number>>(new Set())
  const [shownAt] = useState(() => performance.now())

  const getText = (line: number) => article.lines[indexes[line]].text
  const voice = createVoiceEvents({
    readAloud,
    isReadAloud: config.isReadAloud,
    getTyper: () => typer,
    getLine: (line) => ({ mode, text: getText(line) }),
  })

  const onEnterLine = (line: number) => {
    setCurrent(line)
    setTyped((old) => (old.has(line) ? new Set(Array.from(old).filter((other) => other !== line)) : old))
    voice.onEnterLine(line)
    props.onEnterLine(indexes[line])
  }

  const onLineTyped = (line: number, { correctCount, wrongCount, time, mistakes, keys }: LineResult) => {
    setTyped((old) => new Set(old).add(line))
    playCorrectSound()
    voice.onLineTyped(line)
    tabStorage.write(DRAFT_KEY, undefined)
    props.onLineTyped(indexes[line], { correctCount, wrongCount, time, mistakes, keys })
  }

  // The typer keeps the first functions it gets, so they look up the latest ones.
  const events = { ...voice, onEnterLine, onLineTyped, onFinish: props.onFinish, playKeySound, playWrongSound, config }
  const eventsRef = useRef(events)
  eventsRef.current = events

  const isMountedRef = useRef(false)
  const [typer] = useState(() => {
    const lines = indexes.map((index) => ({
      text: article.lines[index].text,
      blanks: mode === 'cloze' ? getBlanks(index) : [],
      hides: HIDDEN[mode],
    }))
    const typer = new SentenceTyper(lines, () => eventsRef.current.config, {
      onKey: (isRight) => (isRight ? eventsRef.current.playKeySound() : eventsRef.current.playWrongSound()),
      // The first line is entered once the page shows it. Otherwise it would be read twice.
      onEnterLine: (line) => isMountedRef.current && eventsRef.current.onEnterLine(line),
      onEnterWord: (word) => eventsRef.current.onEnterWord(word),
      onStartWord: (word) => eventsRef.current.onStartWord(word),
      onWordTyped: (word) => eventsRef.current.onWordTyped(word),
      onLineTyped: (line, result) => eventsRef.current.onLineTyped(line, result),
      onMistake: (line, draft) => tabStorage.write(DRAFT_KEY, { round, line: article.lines[indexes[line]].id, draft }),
      onFinish: () => eventsRef.current.onFinish(),
    })
    typer.goToLine(current)
    const saved = tabStorage.read<SavedDraft>(DRAFT_KEY)
    if (saved?.round === round && saved.line === article.lines[indexes[current]].id && Array.isArray(saved.draft?.words)) {
      typer.restoreDraft(current, saved.draft)
    }
    return typer
  })
  useEffect(() => {
    isMountedRef.current = true
    eventsRef.current.onEnterLine(typer.line)
    return () => typer.destroy()
  }, [typer])

  usePreloadedWords(
    readAloud,
    config.isReadAloud || mode === 'dictation' ? [current, current + 1].filter((line) => line < indexes.length).map(getText) : [],
  )

  const goTo = (line: number) => {
    if (line >= 0 && line < indexes.length && line !== typer.line) typer.goToLine(line)
  }
  goToRef.current = (index) => goTo(indexes.indexOf(index))

  const { isAway, comeBack, hasTypedRef } = usePracticeKeys({
    typer,
    readAloud,
    onStep: (direction) => goTo(typer.line + direction),
    onEnter: () => {
      if (!hasTypedRef.current && performance.now() - shownAt < MIN_TIME_TO_SKIP) return
      if (typer.isLineTyped) return typer.goOn()
      tabStorage.write(DRAFT_KEY, undefined)
      if (typer.line < indexes.length - 1) typer.goToLine(typer.line + 1)
      else props.onFinish()
    },
    hasHiddenWords: () => mode !== 'copy',
  })

  const { starts } = article
  const hasParts = label === undefined && starts.length > 1
  const part = hasParts ? findPart(starts, indexes[current]) : 0
  const partIndexes = useMemo(() => (hasParts ? indexes.slice(starts[part], starts[part + 1]) : indexes), [hasParts, indexes, starts, part])
  /** The scores are the ones of the part, because a book takes months. */
  const partResults = useMemo(() => {
    const ids = partIndexes.map((index) => article.lines[index].id)
    return toRecord(
      new Map(ids.flatMap((id) => [[id, results.get(id)] as const]).flatMap(([id, result]) => (result ? [[id, result]] : []))),
    )
  }, [article, partIndexes, results])

  const renderNote = (line: number) => {
    const isLast = line === indexes.length - 1
    const isPartEnd = hasParts && !isLast && starts.includes(indexes[line] + 1)
    if (!isPartEnd) return <GoOnKey text={t(isLast ? 'sentence.showResult' : 'sentence.nextLine')} />
    const { wpm, accuracy } = getTotals({ results: partResults })
    const words = getTroubleWords({ results: partResults }).slice(0, MAX_TROUBLE_WORDS)
    return (
      <>
        <span className="shrink-0 font-medium text-green-700 dark:text-green-400">{t('article.partDone', { number: part + 1 })}</span>
        <span className="truncate">{`${wpm} WPM · ${accuracy}%`}</span>
        {words.length > 0 && (
          <span className="truncate">
            {t('article.stuck')}{' '}
            <strong lang="en" translate="no" className="font-mono font-semibold text-gray-900 dark:text-gray-100">
              {words.map(({ word }) => word).join(', ')}
            </strong>
          </span>
        )}
        <GoOnKey text={t('article.nextPart')} />
      </>
    )
  }

  return (
    <>
      <div className="relative w-full flex-1">
        <ArticleFlow
          typer={typer}
          article={article}
          indexes={indexes}
          current={current}
          typed={typed}
          results={results}
          mode={mode}
          isTranslationShown={isTranslationShown}
          isWhole={label === undefined}
          isPaused={isAway}
          renderNote={renderNote}
          onChoose={goTo}
        />
        {isAway && <AwayButton onClick={comeBack} />}
      </div>
      <div className="flex w-full shrink-0 flex-col items-center gap-4 pb-5 pt-3">
        <ArticleDots
          article={article}
          indexes={partIndexes}
          current={indexes[current]}
          results={results}
          typer={typer}
          label={label ?? (hasParts ? t('article.partOf', { number: part + 1, total: starts.length }) : t(`sentence.parts.single.${mode}`))}
        />
        <TotalsRow results={partResults} typer={typer} getKey={(line) => `${article.lines[indexes[line]].id}`} />
      </div>
    </>
  )
}
