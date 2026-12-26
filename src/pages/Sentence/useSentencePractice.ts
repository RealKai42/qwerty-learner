import type { LineResult, LineTyper, TyperEvents, TyperLine, TyperSettings } from './SentenceTyper'
import { HIDDEN } from './SentenceTyper'
import type { Session } from './session'
import { getItems, getMissedWords, getSlowWords, readDraft, saveDraft, saveSession } from './session'
import type { ReadAloud } from './useReadAloud'
import type { Sentence } from './useSentences'
import { getTargets } from './useSentences'
import { createVoiceEvents, usePreloadedWords } from './voiceEvents'
import useKeySound from '@/hooks/useKeySounds'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import type { ISentenceRecord } from '@/utils/db/sentences'
import { useAtomValue } from 'jotai'
import { useEffect, useRef, useState } from 'react'

export type PracticeProps = {
  session: Session
  /** One for each item of the session. */
  sentences: Sentence[]
  readAloud: ReadAloud
  onRecord: (record: Omit<ISentenceRecord, 'id' | 'timeStamp'>) => void
  onFinish: (session: Session) => void
}

export type CreateTyper<Typer> = (lines: TyperLine[], getSettings: () => TyperSettings, events: TyperEvents) => Typer

/** What a session of sentences does with each key: the voice, the records, and the place. The page only shows it. */
export function useSentencePractice<Typer extends LineTyper>(
  { session: initialSession, sentences, readAloud, onRecord, onFinish }: PracticeProps,
  createTyper: CreateTyper<Typer>,
) {
  const [playKeySound, playWrongSound, playCorrectSound] = useKeySound()
  const config = useAtomValue(sentenceConfigAtom)
  const [session, setSession] = useState(initialSession)
  const sessionRef = useRef(session)
  const [typed, setTyped] = useState<ReadonlySet<number>>(new Set())
  const [items] = useState(() => getItems(initialSession))

  const voice = createVoiceEvents({
    readAloud,
    isReadAloud: config.isReadAloud,
    getTyper: () => typer,
    getLine: (line) => ({ mode: items[line].mode, text: sentences[line].en }),
  })

  const update = (change: Partial<Session>) => {
    sessionRef.current = { ...sessionRef.current, ...change }
    setSession(sessionRef.current)
    if (!sessionRef.current.isRetry) saveSession(sessionRef.current)
  }

  const onEnterLine = (line: number) => {
    update({ index: line, isLineTyped: false })
    // Another round for a sentence that is typed already.
    setTyped((old) => (old.has(line) ? new Set(Array.from(old).filter((other) => other !== line)) : old))
    voice.onEnterLine(line)
  }

  const onLineTyped = (line: number, { words, keys, isPhone, ...result }: LineResult) => {
    const { key, word, dict, mode } = items[line]
    setTyped((old) => new Set(old).add(line))
    playCorrectSound()
    voice.onLineTyped(line)

    onRecord({ word, dict, mode, ...result, keys, ...(isPhone && { isPhone }) })
    update({ results: { ...sessionRef.current.results, [key]: { ...result, slowWords: getSlowWords(words) } }, isLineTyped: true })
    saveDraft(undefined)
    // Later in this session, the words with a mistake are hidden as well.
    const missed = result.mistakes.map((mistake) => mistake.word.toLowerCase())
    items.forEach((item, later) => {
      if (later > line && item.word === word) typer.addBlanks(later, missed)
    })
  }

  // The typer keeps the first functions it gets, so they look up the latest ones.
  const events = { ...voice, onEnterLine, onLineTyped, onFinish, playKeySound, playWrongSound, config }
  const eventsRef = useRef(events)
  eventsRef.current = events

  const isMountedRef = useRef(false)
  const [typer] = useState(() => {
    const lines = items.map(({ mode, word }, index) => ({
      text: sentences[index].en,
      blanks: [...getTargets(sentences[index]), ...getMissedWords(initialSession, word)],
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
      onMistake: (line, draft) => {
        if (!sessionRef.current.isRetry) saveDraft({ ...draft, sessionId: sessionRef.current.id, index: line })
      },
      onFinish: () => eventsRef.current.onFinish(sessionRef.current),
    })
    typer.goToLine(initialSession.index)
    const draft = readDraft(initialSession.id, initialSession.index)
    if (draft) typer.restoreDraft(initialSession.index, draft)
    return typer
  })
  useEffect(() => {
    isMountedRef.current = true
    eventsRef.current.onEnterLine(typer.line)
    return () => typer.destroy()
  }, [typer])

  usePreloadedWords(
    readAloud,
    [session.index, session.index + 1]
      .filter((line) => items[line] && (config.isReadAloud || items[line].mode === 'dictation'))
      .map((line) => sentences[line].en),
  )

  const goTo = (line: number) => {
    if (items[line] && line !== typer.line) typer.goToLine(line)
  }
  const step = (direction: 1 | -1) => {
    // Back into the part before, the answers of this one would be on show.
    if (items[typer.line + direction]?.part === items[typer.line].part) goTo(typer.line + direction)
  }

  const skip = () => {
    if (typer.isLineTyped) return typer.goOn()
    const { line } = typer
    const { key, word, dict, mode } = items[line]
    if (!sessionRef.current.results[key] && !sessionRef.current.isRetry) {
      onRecord({ word, dict, mode, time: 0, correctCount: 0, wrongCount: 0, mistakes: [], isSkipped: true })
    }
    saveDraft(undefined)
    if (line < items.length - 1) typer.goToLine(line + 1)
    else onFinish(sessionRef.current)
  }

  return { typer, items, session, typed, goTo, step, skip }
}
