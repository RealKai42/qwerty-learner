import type { Blank, LineDraft, LineResult, LineTyper } from '../Sentence/SentenceTyper'
import { HIDDEN } from '../Sentence/SentenceTyper'
import { getTroubleWords } from '../Sentence/session'
import { getTotals } from '../Sentence/totals'
import type { ReadAloud } from '../Sentence/useReadAloud'
import type { CreateTyper } from '../Sentence/useSentencePractice'
import { createVoiceEvents, usePreloadedWords } from '../Sentence/voiceEvents'
import type { Article, Results } from './article'
import { toRecord } from './article'
import { findPart } from './parts'
import type { TypedLine } from './useArticlePage'
import useKeySound from '@/hooks/useKeySounds'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import type { SentenceMode } from '@/utils/db/sentences'
import { tabStorage } from '@/utils/tabStorage'
import { useAtomValue } from 'jotai'
import type { MutableRefObject } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

const MAX_TROUBLE_WORDS = 3

const DRAFT_KEY = 'articleSentence'
/** The mistakes in the current sentence. Each tab has its own. */
type SavedDraft = { round: string; line: number; draft: LineDraft }

export type ArticlePracticeProps = {
  article: Article
  /** The sentences to type, by their place in the article. */
  indexes: number[]
  startIndex: number
  mode: SentenceMode
  round: string
  results: Results
  getBlanks: (index: number) => Blank[]
  /** Set when only some sentences are typed. */
  label?: string
  /** What comes after the last of the sentences, when it is not the end of the article. */
  nextText?: string
  readAloud: ReadAloud
  /** Where the header puts its wish to see another sentence. */
  goToRef: MutableRefObject<((index: number) => void) | undefined>
  onEnterLine: (index: number) => void
  onLineTyped: (index: number, result: TypedLine) => void
  onFinish: () => void
}

/** What the practice of an article does with each key: the voice, the records, and the place. The page only shows it. */
export function useArticlePractice<Typer extends LineTyper>(props: ArticlePracticeProps, createTyper: CreateTyper<Typer>) {
  const { article, indexes, startIndex, mode, round, results, getBlanks, label, nextText, readAloud, goToRef } = props
  const [playKeySound, playWrongSound, playCorrectSound] = useKeySound()
  const config = useAtomValue(sentenceConfigAtom)
  const [current, setCurrent] = useState(() => Math.max(0, indexes.indexOf(startIndex)))
  const [typed, setTyped] = useState<ReadonlySet<number>>(new Set())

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

  const onLineTyped = (line: number, { correctCount, wrongCount, time, mistakes, keys, isPhone }: LineResult) => {
    setTyped((old) => new Set(old).add(line))
    playCorrectSound()
    voice.onLineTyped(line)
    tabStorage.write(DRAFT_KEY, undefined)
    props.onLineTyped(indexes[line], { correctCount, wrongCount, time, mistakes, keys, ...(isPhone && { isPhone }) })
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
    const typer = createTyper(lines, () => eventsRef.current.config, {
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

  const step = (direction: 1 | -1) => goTo(typer.line + direction)
  /** Goes on, or leaves the sentence out. */
  const goOn = () => {
    if (typer.isLineTyped) return typer.goOn()
    tabStorage.write(DRAFT_KEY, undefined)
    if (typer.line < indexes.length - 1) typer.goToLine(typer.line + 1)
    else props.onFinish()
  }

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

  /** What the end of a part says about it. */
  const getPartEnd = (line: number) => {
    if (!hasParts || (line === indexes.length - 1 && !nextText) || !starts.includes(indexes[line] + 1)) return undefined
    const words = getTroubleWords({ results: partResults }).slice(0, MAX_TROUBLE_WORDS)
    return { number: part + 1, ...getTotals({ results: partResults }), words: words.map(({ word }) => word) }
  }

  return {
    typer,
    current,
    typed,
    goTo,
    step,
    goOn,
    /** The part that the user is in. Without parts, it is all of the sentences. */
    part: hasParts ? { number: part + 1, total: starts.length } : undefined,
    partIndexes,
    partResults,
    getPartEnd,
  }
}
