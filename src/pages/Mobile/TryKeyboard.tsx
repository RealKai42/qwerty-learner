import { playKeySound, preloadKeySound } from './keySound'
import styles from './mobile.module.css'
import { useReducedMotion } from './useReducedMotion'
import classNames from 'classnames'
import type { PointerEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import IconRepeat from '~icons/tabler/repeat'

const WORDS = [
  { name: 'muscle', phonetic: 'ˈmʌsl', translation: '肌肉' },
  { name: 'memory', phonetic: 'ˈmeməri', translation: '记忆' },
]
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

/** The keyboard starts the first word by itself and leaves the rest to the reader. */
const OPENING_LENGTH = 3
const OPENING_DELAY = 900
const OPENING_INTERVAL = 260
const NEXT_WORD_DELAY = 1000
const WRONG_DELAY = 600
/** A finger that moved further than this was scrolling. */
const TAP_DISTANCE = 12

type Phase = 'opening' | 'typing' | 'wrong' | 'correct' | 'finished'
type State = { phase: Phase; wordIndex: number; typed: string; hits: number; misses: number; startedAt?: number; seconds: number }

const START: State = { phase: 'opening', wordIndex: 0, typed: '', hits: 0, misses: 0, seconds: 0 }

function goToNextWord(state: State): State {
  const isLast = state.wordIndex === WORDS.length - 1
  return isLast ? { ...state, phase: 'finished' } : { ...state, phase: 'typing', wordIndex: state.wordIndex + 1, typed: '' }
}

function typeLetter(state: State, letter: string): State {
  // A fast typist does not wait for the next word to appear.
  if (state.phase === 'correct' && state.wordIndex < WORDS.length - 1) return typeLetter(goToNextWord(state), letter)
  if (state.phase !== 'opening' && state.phase !== 'typing') return state
  const { name } = WORDS[state.wordIndex]
  const startedAt = state.startedAt ?? Date.now()
  const typed = state.typed + letter
  if (letter !== name[state.typed.length]) return { ...state, phase: 'wrong', typed, startedAt, misses: state.misses + 1 }

  const isWordDone = typed.length === name.length
  return {
    ...state,
    phase: isWordDone ? 'correct' : 'typing',
    typed,
    startedAt,
    hits: state.hits + 1,
    seconds: isWordDone ? (Date.now() - startedAt) / 1000 : state.seconds,
  }
}

type KeyProps = { letter: string; isNext: boolean; isDown: boolean; onPress: (letter: string) => void }

function Key({ letter, isNext, isDown, onPress }: KeyProps) {
  const start = useRef<{ x: number; y: number }>()

  // Browsers skip the click when two thumbs overlap, so the key listens to the finger itself.
  const onPointerUp = (e: PointerEvent) => {
    const from = start.current
    start.current = undefined
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < TAP_DISTANCE) onPress(letter)
  }

  return (
    <button
      type="button"
      className={classNames(styles.key, isNext && styles.keyNext, isDown && styles.keyDown)}
      tabIndex={isNext ? 0 : -1}
      onPointerDown={(e) => (start.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (start.current = undefined)}
      onClick={(e) => {
        // A click without a pointer comes from a keyboard or a screen reader.
        if (e.detail === 0) onPress(letter)
      }}
    >
      <span className={styles.cap}>{letter}</span>
    </button>
  )
}

type TryKeyboardProps = { sound: string }

/** Two words to type on the phone, with the same rules as the real practice. */
export default function TryKeyboard({ sound }: TryKeyboardProps) {
  const { t, i18n } = useTranslation()
  const isMotionReduced = useReducedMotion()
  const [state, setState] = useState<State>(START)
  const [isSoundOn, setIsSoundOn] = useState(true)
  const [openingKey, setOpeningKey] = useState<string>()
  const { phase, wordIndex, typed, hits, misses, seconds } = state
  const word = WORDS[wordIndex]
  const canType = phase === 'typing' || phase === 'opening'

  useEffect(() => preloadKeySound(sound), [sound])

  const press = useCallback(
    (letter: string) => {
      if (isSoundOn) void playKeySound(sound)
      setState((state) => typeLetter(state, letter))
    },
    [isSoundOn, sound],
  )

  useEffect(() => {
    if (phase !== 'opening') return
    const opening = WORDS[0].name.slice(0, OPENING_LENGTH)
    if (typed === opening || isMotionReduced) {
      setState((state) => ({ ...state, phase: 'typing', typed: opening }))
      return
    }
    const letter = opening[typed.length]
    const timer = window.setTimeout(
      () => {
        setOpeningKey(letter)
        setState((state) => (state.phase === 'opening' ? { ...state, typed: state.typed + letter } : state))
      },
      typed ? OPENING_INTERVAL : OPENING_DELAY,
    )
    return () => window.clearTimeout(timer)
  }, [phase, typed, isMotionReduced])

  useEffect(() => {
    if (!openingKey) return
    const timer = window.setTimeout(() => setOpeningKey(undefined), 130)
    return () => window.clearTimeout(timer)
  }, [openingKey])

  useEffect(() => {
    if (phase !== 'wrong' && phase !== 'correct') return
    const timer = window.setTimeout(
      () =>
        setState((state) => {
          if (state.phase === 'wrong') return { ...state, phase: 'typing', typed: '' }
          return state.phase === 'correct' ? goToNextWord(state) : state
        }),
      phase === 'wrong' ? WRONG_DELAY : NEXT_WORD_DELAY,
    )
    return () => window.clearTimeout(timer)
  }, [phase])

  // A narrow window on a computer shows this page too, and there the real keys should work.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return
      if (/^[a-z]$/i.test(e.key)) press(e.key.toLowerCase())
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [press])

  const nextLetter = canType ? word.name[typed.length] : undefined
  const hint =
    phase === 'wrong' ? t('mobile.wrong') : wordIndex === 0 && canType ? t('mobile.hint') : phase === 'correct' ? t('mobile.correct') : ''

  return (
    <section className={styles.device} aria-label={t('mobile.keyboard')}>
      <div className={styles.display}>
        {phase === 'finished' ? (
          <div className={styles.finish}>
            <p className={styles.finishTitle}>{t('mobile.finishTitle')}</p>
            <p className={styles.finishDetail}>
              {t('mobile.finishDetail', {
                seconds: Math.max(0.1, seconds).toFixed(1),
                accuracy: Math.round((hits / (hits + misses)) * 100),
              })}
            </p>
            <button type="button" className={styles.again} onClick={() => setState({ ...START, phase: 'typing' })}>
              <IconRepeat aria-hidden />
              {t('mobile.again')}
            </button>
          </div>
        ) : (
          <>
            <p className={classNames(styles.word, phase === 'wrong' && styles.wordWrong)} aria-label={word.name}>
              {word.name.split('').map((letter, index) => (
                <span
                  key={index}
                  aria-hidden
                  className={classNames(
                    index < typed.length && (typed[index] === letter ? styles.letterCorrect : styles.letterWrong),
                    index === typed.length && canType && styles.letterNext,
                  )}
                >
                  {letter}
                </span>
              ))}
            </p>
            <p className={styles.meaning}>
              <span>/{word.phonetic}/</span>
              {i18n.language !== 'en' && <span>{word.translation}</span>}
            </p>
            <p className={styles.hint} role="status">
              {hint}
            </p>
          </>
        )}
      </div>

      <div className={styles.panel}>
        <span className={styles.brand}>Qwerty Learner</span>
        <button type="button" role="switch" aria-checked={isSoundOn} className={styles.slider} onClick={() => setIsSoundOn(!isSoundOn)}>
          {t('mobile.sound')}
          <span className={styles.track} aria-hidden />
        </button>
      </div>

      <div className={styles.keys}>
        {ROWS.map((row) => (
          <div key={row} className={styles.row}>
            {row.split('').map((letter) => (
              <Key key={letter} letter={letter} isNext={letter === nextLetter} isDown={letter === openingKey} onPress={press} />
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
