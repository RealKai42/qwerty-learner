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
import { useCallback, useRef, useState } from 'react'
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
  /** Another number for every card, also when the same word comes again. */
  turn: number
}

/** A second click so soon, in ms, was meant for what was there before. The buttons of the next step are in the same place. */
export const CLICK_PAUSE = 350
/** A key that comes so soon after the last letter of a word, or after an answer, was not meant for the next card. */
const KEY_PAUSE = 400

const hasLetters = ({ name }: CardWord) => /[a-z]/i.test(name)

/** Saves cards, and says so when it fails. */
export function useSaveCard() {
  const { t } = useTranslation()
  return useCallback(
    (word: CardWord, isRecalled: boolean, askedAs: AskedAs, undoes?: string) => {
      const { id, saving } = saveCard({ word: word.name, dict: word.dict, isRecalled, askedAs, ...(undoes && { undoes }) })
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
      if (id) save(queue[0], false, 'look', id)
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
export function useCards(session: LoadedSession, onFinish: (undo?: LastStep) => void) {
  const { t } = useTranslation()
  const { goal } = useAtomValue(memorizeConfigAtom)
  // A tablet without a keyboard can't type here. There, every word is only looked at.
  const needsKeyboard = useNeedsKeyboard()
  const isPhone = useIsPhone()
  const canType = isPhone || !needsKeyboard
  const askAs = (word: CardWord): AskedAs =>
    canType && goal === 'spell' && hasLetters(word) && (word.again ? word.again === 'spell' : isReadyToSpell(word.state)) ? 'spell' : 'look'
  const firstPhase = (queue: readonly CardWord[]): Phase => (queue[0] && askAs(queue[0]) === 'spell' ? 'spell' : 'front')

  const [cards, setCards] = useState<Cards>(() => ({ queue: session.words, phase: firstPhase(session.words), turn: 0 }))
  /** Two keys can come before the page is drawn again, so each one goes on from what the one before has left. */
  const cardsRef = useRef(cards)
  /** When the buttons on the page were last others. */
  const changedAtRef = useRef(performance.now())
  const update = (change: Partial<Cards>) => {
    const { phase, turn } = cardsRef.current
    cardsRef.current = { ...cardsRef.current, ...change }
    if (cardsRef.current.phase !== phase || cardsRef.current.turn !== turn) changedAtRef.current = performance.now()
    setCards(cardsRef.current)
  }

  const save = useSaveCard()
  const takeBack = useTakeBack()

  /** Whether the page has only just changed, so that a click or a key may still be for what was there before. */
  const isTooSoon = (by: 'click' | 'key') => performance.now() - changedAtRef.current < (by === 'click' ? CLICK_PAUSE : KEY_PAUSE)

  const open = (queue: readonly CardWord[], change: Partial<Cards> = {}) => {
    update({ queue, phase: firstPhase(queue), isRight: undefined, turn: cardsRef.current.turn + 1, ...change })
    // The last answer can be taken back too, from the page that comes next.
    if (queue.length === 0) onFinish(cardsRef.current.undo)
  }

  /** The word as it comes back after a mistake. Only the first answer of the day moves the next day. */
  const toForgotten = (word: CardWord, askedAs: AskedAs): CardWord => ({
    ...word,
    state: word.again ? word.state : answer(word.state, session.today, false),
    again: askedAs,
  })

  const flip = () => cardsRef.current.phase === 'front' && update({ phase: 'back' })

  /** The answer to a card with the word in view. */
  const judge = (isRecalled: boolean) => {
    const { queue, phase } = cardsRef.current
    const [word] = queue
    if (phase !== 'back' || !word) return
    const undo = { queue, id: save(word, isRecalled, 'look') }
    if (isRecalled) return open(queue.slice(1), { undo })
    const nextQueue = putBack(queue, toForgotten(word, 'look'))
    if (canType && hasLetters(word)) update({ queue: [word, ...nextQueue], phase: 'copy', undo })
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
    save(queue[0], isRight, 'spell')
    update({ isRight, undo: undefined })
  }
  const finishSpelling = () => cardsRef.current.phase === 'spell' && update({ phase: 'spelled' })

  const goOn = () => {
    const { queue, phase, isRight } = cardsRef.current
    if (phase !== 'spelled') return
    open(isRight ? queue.slice(1) : putBack(queue, toForgotten(queue[0], 'spell')))
  }

  const isMarkingRef = useRef(false)
  /** Takes a word away that the user knows well. */
  const markKnown = async () => {
    const { queue, phase, turn } = cardsRef.current
    const [word] = queue
    if ((phase !== 'front' && phase !== 'back') || !word || isMarkingRef.current) return
    isMarkingRef.current = true
    try {
      await addKnownWord(word, { id: word.dict, language: word.language, languageCategory: word.languageCategory })
      if (cardsRef.current.turn === turn) open(queue.slice(1), { undo: { queue, known: word } })
      showNotice(t('memorize.knownDone', { word: word.name }))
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
    open(undo.queue, { undo: undefined })
  }

  return {
    ...cards,
    isTooSoon: useStableCallback(isTooSoon),
    canUndo: cards.undo !== undefined,
    word: cards.queue[0] as CardWord | undefined,
    total: session.words.length,
    // The word that is copied is in the queue twice.
    doneCount: session.words.length - cards.queue.length + (cards.phase === 'copy' ? 1 : 0),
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
