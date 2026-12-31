import type { StudyWordInfo } from './useStudy'
import useKeySounds from '@/hooks/useKeySounds'
import { useStableCallback } from '@/hooks/useStableCallback'
import type { Rhythm, TypeResult } from '@/pages/Typing/phone/WordTyping'
import { WordTyping, createRhythm } from '@/pages/Typing/phone/WordTyping'
import { db } from '@/utils/db'
import { ChapterRecord, WordRecord } from '@/utils/db/record'
import type { IStudy, StudyWord } from '@/utils/db/study'
import { useEffect, useReducer, useRef, useState } from 'react'

/** How long a wrong letter is on show, in milliseconds. */
const WRONG_TIME = 260
/** A longer pause does not count as typing, in milliseconds. */
const MAX_GAP = 5000

type Pass = 1 | 2
type Practice = {
  pass: Pass
  queue: string[]
  missed: string[]
  /** Another number for every word. */
  turn: number
  typing: WordTyping
  isTouched: boolean
  last?: string
}
/** For the record of the chapter. */
type Totals = { time: number; correctCount: number; wrongCount: number; wordCount: number; ids: Promise<number | undefined>[] }

export type WordPracticeOptions = {
  study: IStudy
  words: StudyWord[]
  /** The words of the section, which are those of the chapter. */
  sectionWords: StudyWord[]
  getInfo: (name: string) => StudyWordInfo
  getUnit: (name: string) => number
  onProgress: (play: IStudy['play']) => void
  /** `rest` has the words that were not learned yet, when the user goes on without them. */
  onDone: (missed: string[], rest?: string[]) => void
}

/**
 * The new words of a section, twice: first they are copied, then written from memory. A word that is not remembered comes
 * again at the end, until it is.
 */
export function useWordPractice(options: WordPracticeOptions) {
  const { study, words, sectionWords, getUnit, onProgress, onDone } = options
  const [playKeySound, playWrongSound, playRightSound] = useKeySounds()
  const rhythmRef = useRef<Rhythm>()
  const rhythm = (rhythmRef.current ??= createRhythm())
  const totalsRef = useRef<Totals>({ time: 0, correctCount: 0, wrongCount: 0, wordCount: 0, ids: [] })

  const names = words.map(({ name }) => name)
  const createPractice = (pass: Pass, queue: string[], missed: string[], turn: number, last?: string): Practice => ({
    ...{ pass, queue, missed, turn, last, isTouched: false },
    typing: new WordTyping(queue[0] ?? '', pass === 1, rhythm),
  })
  const ref = useRef<Practice>()
  if (!ref.current) {
    const queue = study.play?.queue.filter((name) => names.includes(name)) ?? []
    ref.current =
      study.play && queue.length > 0
        ? createPractice(
            study.play.pass,
            queue,
            study.play.missed.filter((name) => names.includes(name)),
            0,
          )
        : createPractice(1, names, [], 0)
  }
  const [version, draw] = useReducer((old: number) => old + 1, 0)
  const [wrong, setWrong] = useState<{ at: number; letter: string } | null>(null)
  const [shakeCount, shake] = useReducer((old: number) => old + 1, 0)
  const timerRef = useRef(0)
  const clearWrong = () => {
    window.clearTimeout(timerRef.current)
    setWrong(null)
  }
  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  /** The same record as in a chapter, so that the word is in the review, in the mistakes and in the statistics. */
  const saveRecord = ({ typing, pass, isTouched, queue: [name] }: Practice) => {
    const { times, wrongCount, rightCount, mistakes, isPeeked } = typing
    const timing = times.slice(1).map((time, index) => Math.round(time) - Math.round(times[index]))
    const totals = totalsRef.current
    totals.time += timing.reduce((sum, gap) => sum + Math.min(gap, MAX_GAP), 0)
    totals.correctCount += rightCount
    totals.wrongCount += wrongCount
    totals.wordCount += 1
    if (!study.dict) return
    const record = new WordRecord(name, study.dict, getUnit(name), timing, wrongCount, structuredClone(mistakes))
    if (pass === 2) record.dictation = 'hideAll'
    if (isPeeked) record.isPeeked = true
    if (isTouched) record.isPhone = true
    totals.ids.push(
      db.wordRecords.add(record).then(
        (id) => id as number,
        (error) => {
          console.error('保存单词记录时出错：', error)
          return undefined
        },
      ),
    )
  }

  const saveChapter = async (missed: string[], isTouched: boolean) => {
    if (!study.dict || study.extra || sectionWords.length === 0) return
    const { time, correctCount, wrongCount, wordCount, ids } = totalsRef.current
    const right = sectionWords.flatMap(({ name }, index) => {
      const isMissed = names.includes(name) ? missed.includes(name) : study.results[name] === 'missed'
      return isMissed ? [] : index
    })
    const wordIds = (await Promise.all(ids)).filter((id): id is number => id !== undefined)
    const seconds = Math.max(1, Math.round(time / 1000))
    const record = new ChapterRecord(
      study.dict,
      study.unit,
      seconds,
      correctCount,
      wrongCount,
      wordCount,
      right,
      sectionWords.length,
      wordIds,
    )
    if (isTouched) record.isPhone = true
    await db.chapterRecords.add(record).catch((error) => console.error('保存章节记录时出错：', error))
  }

  const finishWord = (practice: Practice) => {
    const { pass, queue, typing, turn, isTouched } = practice
    const [name, ...rest] = queue
    saveRecord(practice)
    const isMissed = pass === 2 && typing.isPeeked
    const missed = isMissed && !practice.missed.includes(name) ? [...practice.missed, name] : practice.missed
    const left = isMissed ? [...rest, name] : rest
    if (left.length === 0 && pass === 2) {
      void saveChapter(missed, isTouched)
      return onDone(missed)
    }
    ref.current = left.length === 0 ? createPractice(2, names, missed, turn + 1, name) : createPractice(pass, left, missed, turn + 1, name)
    onProgress({ pass: ref.current.pass, queue: ref.current.queue, missed })
  }

  const type = (letter: string, now: number, { isFacing = false, isTouched = false } = {}): TypeResult => {
    // Two keys can come before the page is drawn again.
    const { current: practice = createPractice(1, names, [], 0) } = ref
    const { typing } = practice
    if (typing.isDone) return { kind: 'none' }
    if (isTouched) practice.isTouched = true
    const result = typing.type(letter, now, { isFacing })
    if (result.kind === 'wrong') {
      playWrongSound()
      setWrong({ at: result.at, letter: result.letter })
      shake()
      window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(clearWrong, WRONG_TIME)
    } else if (result.kind === 'back') {
      clearWrong()
      shake()
    } else if (result.kind === 'right') {
      if (wrong) clearWrong()
      if (result.isDone) {
        playRightSound()
        finishWord(practice)
      }
    }
    draw()
    return result
  }

  /** The user can't remember the word, and types it while it is in view. */
  const giveUp = () => {
    const typing = ref.current?.typing
    if (!typing || typing.isShown) return
    typing.peek()
    typing.setShown(true)
    draw()
  }

  /** Goes on to the text. The words that did not come yet are still to be learned. */
  const skip = () => {
    const { pass = 1, queue = names, missed = [] } = ref.current ?? {}
    if (pass === 2)
      return onDone(
        missed,
        queue.filter((name) => !missed.includes(name)),
      )
    // A word that was only copied is not remembered yet.
    onDone(
      names.filter((name) => !queue.includes(name)),
      queue,
    )
  }

  return {
    ...ref.current,
    total: names.length,
    version,
    wrong,
    shakeCount,
    playKeySound,
    type: useStableCallback(type),
    giveUp: useStableCallback(giveUp),
    skip: useStableCallback(skip),
  }
}
