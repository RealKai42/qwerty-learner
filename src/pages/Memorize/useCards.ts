import type { LoadedSession } from './useSession'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { useStableCallback } from '@/hooks/useStableCallback'
import { memorizeConfigAtom } from '@/store/memorizeAtom'
import { showNotice } from '@/store/noticeAtom'
import { saveCard } from '@/utils/db/cards'
import { addKnownWord, removeKnownWord } from '@/utils/db/known-words'
import type { CardWord } from '@/utils/memorize'
import type { AskedAs } from '@/utils/memorize/plan'
import { putBack } from '@/utils/memorize/plan'
import { answer, isReadyToSpell } from '@/utils/memorize/schedule'
import { useAtomValue } from 'jotai'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * `front`: the word, and the user thinks of its meaning. `back`: all of the card. `copy`: a forgotten word is typed while it
 * is in view. `spell`: the word is typed from its meaning. `spelled`: all of the card after that.
 */
export type Phase = 'front' | 'back' | 'copy' | 'spell' | 'spelled'

/** The way back from an answer: the words that were left before it, and what it has saved. */
export type LastStep = { queue: readonly CardWord[]; id?: string; known?: CardWord }

type Cards = {
  queue: readonly CardWord[]
  phase: Phase
  /** Whether the last word was typed from memory. */
  isRight?: boolean
  /** The way back from the last answer. */
  undo?: LastStep
  /** How many new words are still on their way, in place of ones that the user has known. */
  comingCount: number
  /** The word that was just marked as known. The page says so for a while. */
  marked?: string
  /** Another number for every card, also when the same word comes again. */
  turn: number
}

/** A second click so soon, in ms, was meant for what was there before. The buttons of the next step are in the same place. */
export const CLICK_PAUSE = 350
/** A key that comes so soon after the last letter of a word, or after an answer, was not meant for the next card. */
const KEY_PAUSE = 400
/** How long the page says that a word is known now, in ms. */
const MARKED_DURATION = 4000

const hasLetters = ({ name }: CardWord) => /[a-z]/i.test(name)

/** Saves cards, and says so when it fails. */
export function useSaveCard() {
  const { t } = useTranslation()
  return useCallback(
    (word: CardWord, isRecalled: boolean, askedAs: AskedAs, more: { duration?: number; undoes?: string }) => {
      const { id, saving } = saveCard({ word: word.name, dict: word.dict, isRecalled, askedAs, ...more })
      saving.catch((error) => {
        console.error('保存记单词的记录时出错：', error)
        showNotice(t('memorize.saveFailed'))
      })
      return id
    },
    [t],
  )
}

/** Takes back what an answer has saved. */
export function useTakeBack() {
  const { t } = useTranslation()
  const save = useSaveCard()
  return useCallback(
    async ({ queue, id, known }: LastStep) => {
      if (id) save(queue[0], false, 'look', { undoes: id })
      if (!known) return
      await removeKnownWord(known, known.language).catch((error) => {
        console.error('更新熟词时出错：', error)
        showNotice(t('wordBook.saveFailed'))
      })
    },
    [save, t],
  )
}

/** The cards that are left, and what the answers do to them. */
export function useCards(
  session: LoadedSession,
  onFinish: (undo?: LastStep) => void,
  loadNewWord: (exclude: ReadonlySet<string>) => Promise<CardWord | undefined>,
) {
  const { t } = useTranslation()
  const { goal } = useAtomValue(memorizeConfigAtom)
  // A tablet without a keyboard can't type here. There, every word is only looked at.
  const needsKeyboard = useNeedsKeyboard()
  const isPhone = useIsPhone()
  const canType = isPhone || !needsKeyboard
  const askAs = (word: CardWord): AskedAs =>
    canType && goal === 'spell' && hasLetters(word) && (word.again ? word.again === 'spell' : isReadyToSpell(word.state)) ? 'spell' : 'look'
  const firstPhase = (queue: readonly CardWord[]): Phase => (queue[0] && askAs(queue[0]) === 'spell' ? 'spell' : 'front')

  const [cards, setCards] = useState<Cards>(() => ({
    queue: session.words,
    phase: firstPhase(session.words),
    turn: 0,
    comingCount: 0,
  }))
  /** Two keys can come before the page is drawn again, so each one goes on from what the one before has left. */
  const cardsRef = useRef(cards)
  /** When the buttons on the page were last others. */
  const changedAtRef = useRef(performance.now())
  /** When the card came. */
  const openedAtRef = useRef(performance.now())
  const isMarkingRef = useRef(false)
  const getDuration = () => Math.round(performance.now() - openedAtRef.current)
  const update = (change: Partial<Cards>) => {
    const { phase, turn } = cardsRef.current
    cardsRef.current = { ...cardsRef.current, ...change }
    if (cardsRef.current.phase !== phase || cardsRef.current.turn !== turn) changedAtRef.current = performance.now()
    setCards(cardsRef.current)
  }

  const finish = useStableCallback(onFinish)
  const loadAnother = useStableCallback(loadNewWord)
  const save = useSaveCard()
  const takeBack = useTakeBack()

  /** Whether the page has only just changed, so that a click or a key may still be for what was there before. */
  const isTooSoon = (by: 'click' | 'key') => performance.now() - changedAtRef.current < (by === 'click' ? CLICK_PAUSE : KEY_PAUSE)

  const open = (queue: readonly CardWord[], change: Partial<Cards> = {}) => {
    update({ queue, phase: firstPhase(queue), isRight: undefined, marked: undefined, turn: cardsRef.current.turn + 1, ...change })
    openedAtRef.current = performance.now()
    // The last answer can be taken back too, from the page that comes next.
    if (queue.length === 0 && cardsRef.current.comingCount === 0) finish(cardsRef.current.undo)
  }

  /** The word as it comes back after a mistake. Only the first answer of the day moves the next day. */
  const toForgotten = (word: CardWord, askedAs: AskedAs): CardWord => ({
    ...word,
    state: word.again ? word.state : answer(word.state, session.today, false),
    again: askedAs,
  })

  const flip = () => cardsRef.current.phase === 'front' && update({ phase: 'back', marked: undefined })

  /** The answer to a card with the word in view. */
  const judge = (isRecalled: boolean) => {
    const { queue, phase } = cardsRef.current
    const [word] = queue
    // The word may be on its way out, as one that the user knows well.
    if (phase !== 'back' || !word || isMarkingRef.current) return
    const undo = { queue, id: save(word, isRecalled, 'look', { duration: getDuration() }) }
    if (isRecalled) return open(queue.slice(1), { undo })
    const nextQueue = putBack(queue, toForgotten(word, 'look'))
    // Who only wants to know the word has no need to write it.
    if (canType && goal === 'spell' && hasLetters(word)) update({ queue: [word, ...nextQueue], phase: 'copy', undo })
    else open(nextQueue, { undo })
  }

  /** The forgotten word is typed. It is still the first one, before the ones that come next. */
  const finishCopy = () => {
    const { queue, phase, undo } = cardsRef.current
    if (phase === 'copy') open(queue.slice(1), { undo })
  }

  /** What was typed is saved at the moment it is clear, because the page can be closed at any time. */
  const noteSpelling = (isRight: boolean) => {
    const { queue, isRight: old } = cardsRef.current
    if (old !== undefined || !queue[0]) return
    save(queue[0], isRight, 'spell', { duration: getDuration() })
    update({ isRight, undo: undefined })
  }
  const finishSpelling = () => cardsRef.current.phase === 'spell' && update({ phase: 'spelled' })

  const goOn = () => {
    const { queue, phase, isRight } = cardsRef.current
    if (phase !== 'spelled') return
    open(isRight ? queue.slice(1) : putBack(queue, toForgotten(queue[0], 'spell')))
  }

  /** The words of this session, which must not come a second time. */
  const namesRef = useRef(new Set(session.words.map(({ name }) => name)))
  const loadingRef = useRef<Promise<void>>(Promise.resolve())
  /** The known words that still wait for the new one in their place, and what has come for the others. */
  const waitingRef = useRef(new Set<CardWord>())
  const cameRef = useRef(new Map<CardWord, string>())
  const isGoneRef = useRef(false)
  useEffect(() => {
    isGoneRef.current = false
    return () => {
      isGoneRef.current = true
    }
  }, [])

  const { marked, turn } = cards
  useEffect(() => {
    if (!marked) return
    const timer = window.setTimeout(() => update({ marked: undefined }), MARKED_DURATION)
    return () => window.clearTimeout(timer)
  }, [marked, turn])

  /** Another new word in place of the one that the user has known. */
  const addNewWord = (known: CardWord) => {
    waitingRef.current.add(known)
    // One after the other, or two would get the same word.
    loadingRef.current = loadingRef.current.then(async () => {
      if (!waitingRef.current.has(known)) return
      const word = await loadAnother(namesRef.current).catch((error) => {
        console.error('Failed to load another word:', error)
        return undefined
      })
      // The step was taken back in the meantime.
      if (isGoneRef.current || !waitingRef.current.delete(known)) return
      const { queue, undo } = cardsRef.current
      const comingCount = cardsRef.current.comingCount - 1
      if (!word) {
        update({ comingCount })
        // The user was waiting for it.
        if (queue.length === 0 && comingCount === 0) finish(undo)
        return
      }
      namesRef.current.add(word.name)
      cameRef.current.set(known, word.name)
      // It is still there when a later answer is taken back.
      const nextUndo = undo && undo.known !== known ? { ...undo, queue: [...undo.queue, word] } : undo
      const change = { comingCount, undo: nextUndo, marked: cardsRef.current.marked }
      if (queue.length === 0) open([word], change)
      else update({ queue: [...queue, word], ...change })
    })
  }

  /** Takes a word away that the user knows well. */
  const markKnown = async () => {
    const { queue, phase, turn } = cardsRef.current
    const [word] = queue
    if ((phase !== 'front' && phase !== 'back') || !word || isMarkingRef.current) return
    isMarkingRef.current = true
    try {
      await addKnownWord(word, { id: word.dict, language: word.language, languageCategory: word.languageCategory })
      if (cardsRef.current.turn === turn) {
        // The words that are due are as many as they are.
        const isNew = word.kind !== 'review'
        // A new word may have come in the meantime.
        const { queue } = cardsRef.current
        const comingCount = cardsRef.current.comingCount + (isNew ? 1 : 0)
        open(queue.slice(1), { undo: { queue, known: word }, comingCount, marked: word.name })
        if (isNew) addNewWord(word)
      }
    } catch (error) {
      console.error('更新熟词时出错：', error)
      showNotice(t('wordBook.saveFailed'))
    } finally {
      isMarkingRef.current = false
    }
  }

  const undo = () => {
    const { undo, phase } = cardsRef.current
    if (!undo || phase === 'spelled') return
    takeBack(undo)
    // The new word that has come for a known one goes again.
    const { known } = undo
    const came = known && cameRef.current.get(known)
    if (came) namesRef.current.delete(came)
    if (known) cameRef.current.delete(known)
    const comingCount = cardsRef.current.comingCount - (known && waitingRef.current.delete(known) ? 1 : 0)
    open(undo.queue, { undo: undefined, comingCount })
  }

  return {
    ...cards,
    isTooSoon: useStableCallback(isTooSoon),
    canUndo: cards.undo !== undefined,
    word: cards.queue[0] as CardWord | undefined,
    total: session.words.length,
    // The word that is copied is in the queue twice.
    doneCount: session.words.length - cards.queue.length - cards.comingCount + (cards.phase === 'copy' ? 1 : 0),
    flip: useStableCallback(flip),
    judge: useStableCallback(judge),
    finishCopy: useStableCallback(finishCopy),
    noteSpelling: useStableCallback(noteSpelling),
    finishSpelling: useStableCallback(finishSpelling),
    goOn: useStableCallback(goOn),
    markKnown: useStableCallback(markKnown),
    undo: useStableCallback(undo),
  }
}
