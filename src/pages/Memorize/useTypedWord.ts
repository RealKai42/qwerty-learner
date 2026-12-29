import type { Phase } from './useCards'
import useKeySounds from '@/hooks/useKeySounds'
import { useStableCallback } from '@/hooks/useStableCallback'
import type { Rhythm, TypeResult } from '@/pages/Typing/phone/WordTyping'
import { WordTyping, createRhythm } from '@/pages/Typing/phone/WordTyping'
import { db } from '@/utils/db'
import { WordRecord } from '@/utils/db/record'
import type { CardWord } from '@/utils/memorize'
import { useEffect, useReducer, useRef, useState } from 'react'

/** How long a wrong letter is on show. */
const WRONG_TIME = 260
/** The chapter of a word that is typed outside of the chapters, as in a review. */
const NO_CHAPTER = -1

type TypedWordOptions = {
  word: CardWord
  phase: Phase
  /** Another number for every card. */
  turn: number
  onSpelled: (isRight: boolean) => void
  onFinish: () => void
}

/** The word under the keys. It takes the keys as the practice of a phone does: one slip is free, and after the second the word is shown. */
export function useTypedWord({ word, phase, turn, onSpelled, onFinish }: TypedWordOptions) {
  const [playKeySound, playWrongSound, playRightSound] = useKeySounds()
  const rhythmRef = useRef<Rhythm>()
  rhythmRef.current ??= createRhythm()
  const isSpelling = phase === 'spell' || phase === 'spelled'
  const typingRef = useRef<{ key: string; typing: WordTyping; isTouched: boolean }>()
  const key = `${turn}/${isSpelling ? 'spell' : phase === 'copy' ? 'copy' : 'look'}`
  if (typingRef.current?.key !== key)
    typingRef.current = { key, typing: new WordTyping(word.name, !isSpelling, rhythmRef.current), isTouched: false }
  const { typing } = typingRef.current

  const [version, draw] = useReducer((old: number) => old + 1, 0)
  const [wrong, setWrong] = useState<{ at: number; letter: string } | null>(null)
  const [shakeCount, shake] = useReducer((old: number) => old + 1, 0)
  const timerRef = useRef(0)
  const clearWrong = () => {
    window.clearTimeout(timerRef.current)
    setWrong(null)
  }
  useEffect(() => {
    clearWrong()
    return () => window.clearTimeout(timerRef.current)
  }, [key])

  /** It counts as practice, as the typing in a chapter does, with its mistakes and its time. */
  const saveRecord = () => {
    const { times, wrongCount, mistakes, isPeeked } = typing
    const timing = times.slice(1).map((time, i) => Math.round(time) - Math.round(times[i]))
    const record = new WordRecord(word.name, word.dict, NO_CHAPTER, timing, wrongCount, structuredClone(mistakes))
    if (isSpelling) record.dictation = 'hideAll'
    if (isPeeked) record.isPeeked = true
    if (typingRef.current?.isTouched) record.isPhone = true
    db.wordRecords.add(record).catch((error) => console.error('保存单词记录时出错：', error))
  }

  const type = (letter: string, now: number, { isFacing = false, isTouched = false } = {}): TypeResult => {
    if ((phase !== 'copy' && phase !== 'spell') || typing.isDone) return { kind: 'none' }
    if (isTouched && typingRef.current) typingRef.current.isTouched = true
    const result = typing.type(letter, now, { isFacing })
    if (result.kind === 'wrong') {
      playWrongSound()
      setWrong({ at: result.at, letter: result.letter })
      shake()
      window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(clearWrong, WRONG_TIME)
      if (typing.isPeeked) onSpelled(false)
    } else if (result.kind === 'back') {
      clearWrong()
      shake()
    } else if (result.kind === 'right') {
      if (wrong) clearWrong()
      if (result.isDone) {
        playRightSound()
        saveRecord()
        if (isSpelling) onSpelled(!typing.isPeeked)
        onFinish()
      }
    }
    draw()
    return result
  }

  /** The user can't remember the word, and types it while it is in view. */
  const giveUp = () => {
    if (phase !== 'spell' || typing.isShown) return
    typing.peek()
    typing.setShown(true)
    onSpelled(false)
    draw()
  }

  return { typing, version, wrong, shakeCount, playKeySound, type: useStableCallback(type), giveUp: useStableCallback(giveUp) }
}
