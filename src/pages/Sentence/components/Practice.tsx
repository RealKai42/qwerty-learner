import type { LineResult } from '../SentenceTyper'
import { SentenceTyper } from '../SentenceTyper'
import { getCharacter } from '../keys'
import type { Session } from '../session'
import { getItems, getMissedWords, getSlowWords, readDraft, saveDraft, saveSession } from '../session'
import { getTotals } from '../totals'
import type { ReadAloud } from '../useReadAloud'
import type { Sentence } from '../useSentences'
import { getTarget } from '../useSentences'
import Flow from './Flow'
import SessionDots from './SessionDots'
import { useActionHotkey, useHoldHotkey } from '@/hooks/useActionHotkey'
import useKeySound from '@/hooks/useKeySounds'
import InfoBox from '@/pages/Typing/components/Speed/InfoBox'
import { sentenceConfigAtom } from '@/store/sentenceAtom'
import { formatDuration } from '@/utils'
import type { ISentenceRecord } from '@/utils/db/sentences'
import { isControlFocused, isDialogOpen } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type PracticeProps = {
  session: Session
  /** One for each item of the session. */
  sentences: Sentence[]
  readAloud: ReadAloud
  onRecord: (record: Omit<ISentenceRecord, 'id' | 'timeStamp'>) => void
  onFinish: (session: Session) => void
}

/** Types the sentences of one session. A new session needs a new key. */
export default function Practice({ session: initialSession, sentences, readAloud, onRecord, onFinish }: PracticeProps) {
  const { t } = useTranslation()
  const [playKeySound, playWrongSound, playCorrectSound] = useKeySound()
  const config = useAtomValue(sentenceConfigAtom)
  const [session, setSession] = useState(initialSession)
  const sessionRef = useRef(session)
  const [typed, setTyped] = useState<ReadonlySet<number>>(new Set())
  const [items] = useState(() => getItems(initialSession))
  const [isAway, setIsAway] = useState(() => !document.hasFocus())

  const update = (change: Partial<Session>) => {
    sessionRef.current = { ...sessionRef.current, ...change }
    setSession(sessionRef.current)
    if (!sessionRef.current.isRetry) saveSession(sessionRef.current)
  }

  const onEnterLine = (line: number) => {
    update({ index: line, isLineTyped: false })
    // Another round for a sentence that is typed already.
    setTyped((old) => (old.has(line) ? new Set(Array.from(old).filter((other) => other !== line)) : old))
    const { mode } = items[line]
    const { en } = sentences[line]
    readAloud.setCurrent(en)
    // The other ways would give the answer away.
    const isRead = mode === 'dictation' || (mode === 'copy' && config.isReadAloud)
    if (isRead) readAloud.readWhenAllowed(en)
    else readAloud.stop()
    // The other ways read the sentence once it is typed.
    if (!isRead && config.isReadAloud) readAloud.preload(en)
    const next = sentences[line + 1]
    if (next && (config.isReadAloud || items[line + 1].mode === 'dictation')) readAloud.preload(next.en)
  }

  const onLineTyped = (line: number, { words, ...result }: LineResult) => {
    const { key, word, dict, mode } = items[line]
    setTyped((old) => new Set(old).add(line))
    playCorrectSound()
    if (config.isReadAloud && (mode === 'cloze' || mode === 'translation')) readAloud.read(sentences[line].en)

    onRecord({ word, dict, mode, ...result })
    update({ results: { ...sessionRef.current.results, [key]: { ...result, slowWords: getSlowWords(words) } }, isLineTyped: true })
    saveDraft(undefined)
    // Later in this session, the words with a mistake are hidden as well.
    const missed = result.mistakes.map((mistake) => mistake.word.toLowerCase())
    items.forEach((item, later) => {
      if (later > line && item.word === word) typer.addBlanks(later, missed)
    })
  }

  // The typer keeps the first functions it gets, so they look up the latest ones.
  const eventsRef = useRef({ onEnterLine, onLineTyped, onFinish, playKeySound, playWrongSound, config })
  eventsRef.current = { onEnterLine, onLineTyped, onFinish, playKeySound, playWrongSound, config }

  const isMountedRef = useRef(false)
  const [typer] = useState(() => {
    const lines = items.map(({ mode, word }, index) => ({
      text: sentences[index].en,
      blanks: [getTarget(sentences[index]), ...getMissedWords(initialSession, word)],
      hides: mode === 'copy' ? ('nothing' as const) : mode === 'cloze' ? ('blanks' as const) : ('all' as const),
    }))
    const typer = new SentenceTyper(lines, () => eventsRef.current.config, {
      onKey: (isRight) => (isRight ? eventsRef.current.playKeySound() : eventsRef.current.playWrongSound()),
      // The first line is entered once the page shows it. Otherwise it would be read twice.
      onEnterLine: (line) => isMountedRef.current && eventsRef.current.onEnterLine(line),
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

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || isDialogOpen()) return
    if (event.key === 'Backspace') {
      event.preventDefault()
      typer.deleteBackward(event.altKey || event.ctrlKey || event.metaKey)
      return
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if ((event.key === 'Enter' || event.key === ' ') && isControlFocused()) return
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      step(event.key === 'ArrowUp' ? -1 : 1)
      return
    }
    const character = event.key === 'Enter' ? '' : getCharacter(event)
    if (!character && event.key !== 'Enter') return
    event.preventDefault()
    // A key that is held down is typed once.
    if (event.repeat) return
    readAloud.readPending()
    if (character) typer.type(character)
    else skip()
  }
  const onKeyDownRef = useRef(onKeyDown)
  onKeyDownRef.current = onKeyDown

  // A layout effect, so that a key counts from the moment the sentence is on show.
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDownRef.current(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  useHoldHotkey('peek', (isHeld) => typer.setPeeking(isHeld))
  useActionHotkey('pronounce', readAloud.readCurrent)
  useActionHotkey('prevWord', () => step(-1))
  useActionHotkey('nextWord', () => step(1))

  const stopRef = useRef(readAloud.stop)
  stopRef.current = readAloud.stop
  useEffect(() => {
    const onChange = () => {
      setIsAway(!document.hasFocus())
      if (!document.hasFocus()) stopRef.current()
    }
    window.addEventListener('focus', onChange)
    window.addEventListener('blur', onChange)
    return () => {
      window.removeEventListener('focus', onChange)
      window.removeEventListener('blur', onChange)
    }
  }, [])

  const totals = getTotals(session)
  return (
    <>
      <div className="relative w-full flex-1">
        <Flow
          typer={typer}
          items={items}
          sentences={sentences}
          parts={session.parts}
          current={session.index}
          typed={typed}
          isPaused={isAway}
          onChoose={goTo}
        />
        {isAway && (
          <button
            type="button"
            className="absolute bottom-3 left-1/2 z-10 h-9 -translate-x-1/2 whitespace-nowrap rounded-full bg-gray-900 px-4 text-sm text-white shadow-lg dark:bg-gray-100 dark:text-gray-900"
            onClick={(e) => {
              e.currentTarget.blur()
              window.focus()
              setIsAway(false)
            }}
          >
            {t('sentence.focus')}
          </button>
        )}
      </div>
      <div className="flex w-full shrink-0 flex-col items-center gap-4 pb-5 pt-3">
        <SessionDots session={session} />
        <div data-testid="totals" className="flex items-baseline justify-center gap-6 md:gap-10">
          <InfoBox info={formatDuration(totals.seconds)} description={t('speed.time')} />
          <InfoBox info={`${totals.keyCount}`} description={t('speed.input')} />
          <InfoBox info={`${totals.wpm}`} description="WPM" />
          <InfoBox info={`${totals.accuracy}%`} description={t('result.accuracy')} />
        </div>
      </div>
    </>
  )
}
