import useKeySounds from '@/hooks/useKeySounds'
import { isDialogOpen } from '@/utils/hotkeys'
import type { RefObject } from 'react'
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'

/** The first words of CET-4, with the phonetics and meanings of the dictionary. */
export const DEMO_WORDS = [
  { name: 'govern', phonetic: "'ɡʌvɚn", translation: 'vt. 统治，治理，支配' },
  { name: 'analyse', phonetic: "'æn(ə)laɪz", translation: 'vt. 分析；分解；解析' },
  { name: 'discourage', phonetic: "dɪs'kɝɪdʒ", translation: 'vt. 使泄气，使灰心' },
  { name: 'remote', phonetic: "rɪ'mot", translation: 'adj. 遥远的；偏僻的' },
  { name: 'kettle', phonetic: "'kɛtl", translation: 'n. 水壶' },
]

const SECONDS_PER_LETTER = 0.245
const FIRST_DELAY = 1600
const LETTER_DELAY = 210
const WORD_DELAY = 500
const NEXT_WORD_DELAY = 1100
/** The demo waits this long after the last key of the visitor. */
const TAKEOVER_TIME = 4000

type DemoState = { wordIndex: number; typed: number; letters: number; misses: number }

const START: DemoState = { wordIndex: 1, typed: 5, letters: 34, misses: 0 }

const isWordDone = ({ wordIndex, typed }: DemoState) => typed >= DEMO_WORDS[wordIndex].name.length

/** Without a letter, the next one of the word is typed. */
function typeLetter(state: DemoState, letter: string | undefined): DemoState {
  if (isWordDone(state)) {
    const isLast = state.wordIndex === DEMO_WORDS.length - 1
    const next = isLast ? { wordIndex: 0, typed: 0, letters: 0, misses: 0 } : { ...state, wordIndex: state.wordIndex + 1, typed: 0 }
    return typeLetter(next, letter)
  }
  const isCorrect = !letter || letter === DEMO_WORDS[state.wordIndex].name[state.typed]
  // A wrong letter starts the word again, as in practice.
  return isCorrect ? { ...state, typed: state.typed + 1, letters: state.letters + 1 } : { ...state, typed: 0, misses: state.misses + 1 }
}

/** A practice that types on its own. A visitor who types takes over, and it goes on after a while. */
export function usePracticeDemo(container: RefObject<HTMLElement>) {
  const [state, dispatch] = useReducer(typeLetter, START)
  const [isVisible, setIsVisible] = useState(false)
  const lastKeyAt = useRef(0)
  const latestState = useRef(state)
  const [playKey, playWrong] = useKeySounds()

  useLayoutEffect(() => {
    latestState.current = state
  }, [state])

  useEffect(() => {
    if (!container.current) return
    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting))
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [container])

  useEffect(() => {
    if (!isVisible || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timer = window.setTimeout(function typeNext() {
      if (Date.now() - lastKeyAt.current > TAKEOVER_TIME) dispatch(undefined)
      const { typed } = latestState.current
      timer = window.setTimeout(typeNext, isWordDone(latestState.current) ? NEXT_WORD_DELAY : typed ? LETTER_DELAY : WORD_DELAY)
    }, FIRST_DELAY)
    return () => window.clearTimeout(timer)
  }, [isVisible])

  const press = useCallback(
    (letter?: string) => {
      lastKeyAt.current = Date.now()
      playKey()
      if (typeLetter(latestState.current, letter).misses > latestState.current.misses) playWrong()
      dispatch(letter)
    },
    [playKey, playWrong],
  )

  useEffect(() => {
    if (!isVisible) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat || isDialogOpen()) return
      if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase())
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isVisible, press])

  return { ...state, seconds: state.letters * SECONDS_PER_LETTER, press }
}
