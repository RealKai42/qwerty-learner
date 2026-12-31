import { Fingers } from './Fingers'
import type { Press } from './Fingers'
import type { WordTyping } from './WordTyping'
import { toKeyLetter } from './WordTyping'
import style from './index.module.css'
import type { KeyboardLayout } from './keyLayout'
import { useStableCallback } from '@/hooks/useStableCallback'
import { readRussianKey } from '@/utils/cyrillic'
import { keyOfHangul, readHangulKey } from '@/utils/hangul'
import { hasAccent, toPlainKeys } from '@/utils/letterKeys'
import { forwardRef, memo, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** A letter of a keyboard that is connected. One with an accent counts as its key here, and ß and œ as both of theirs. */
function readLetter(key: string, hasDigits: boolean): string | undefined {
  if (key.length !== 1) return undefined
  if (/\d/.test(key)) return hasDigits ? key : undefined
  const keys = toPlainKeys(key)
  return keys.length > 1 ? key.toLowerCase() : keys[0]
}

/** The letter over such a key would be cut off at the side of the screen. */
const getEdge = (rows: string[], letter: string) =>
  rows.some((row) => row.length === rows[0].length && row[0] === letter)
    ? 'left'
    : rows.some((row) => row.length === rows[0].length && row[row.length - 1] === letter)
      ? 'right'
      : undefined
/** How long a key stays pressed after a very short tap, so that it is seen, in milliseconds. */
const RELEASE_TIME = 45
/** A finger does not hide a key that is wider than this. */
const MAX_COVERED_UNIT = 56
/** How long a wrong key is red. */
const WRONG_TIME = 260
/** A click this soon after a touch comes from the touch. Without one, a screen reader pressed the key. */
const CLICK_TIME = 700

export type KeyboardRef = {
  /** Marks a key as wrong for a moment. */
  showWrong: (letter: string) => void
}

type KeyboardProps = {
  /** What is on the keys, when it is not the Latin letters. */
  labels?: Record<string, string | undefined>
  /** The key to press now, for letters whose places the user may not know. */
  nextKey?: string | null
  /** What is on that key now, when Shift would change it. */
  nextLabel?: string
  /** Whether that key is pressed twice for the letter, and whether the first time is over. */
  twice?: 'first' | 'again'
  layout: KeyboardLayout
  getWord: () => WordTyping
  onPress: (press: Press, now: number) => void
  /** A finger is down, whatever it is on. */
  onTouch: (now: number) => void
  /** A finger is up. From then on, a phone allows sound. */
  onRelease: () => void
}

/**
 * The letters as keys on the screen. What a finger does to a key goes straight to its element, because a render for every
 * touch would come between the finger and the letter.
 */
const Keyboard = forwardRef<KeyboardRef, KeyboardProps>(
  ({ labels, nextKey, nextLabel, twice, layout, getWord, onPress, onTouch, onRelease }, ref) => {
    const { t } = useTranslation()
    const areaRef = useRef<HTMLElement>(null)
    const padRef = useRef<HTMLDivElement>(null)
    const layoutRef = useRef(layout)
    layoutRef.current = layout
    const lastTouchRef = useRef(-Infinity)

    const handlers = {
      getWord: useStableCallback(getWord),
      onPress: useStableCallback(onPress),
      onTouch: useStableCallback(onTouch),
      onRelease: useStableCallback(onRelease),
    }
    const handlersRef = useRef(handlers)

    const getKey = (letter: string) => padRef.current?.children[layoutRef.current.rows.join('').indexOf(letter)]

    useImperativeHandle(ref, () => {
      let timer = 0
      return {
        showWrong(letter) {
          const clear = () =>
            layoutRef.current.rows
              .join('')
              .split('')
              .forEach((other) => getKey(other)?.classList.remove(style.wrongKey))
          clear()
          window.clearTimeout(timer)
          getKey(letter)?.classList.add(style.wrongKey)
          timer = window.setTimeout(clear, WRONG_TIME)
        },
      }
    }, [])

    useLayoutEffect(() => {
      const area = areaRef.current
      const pad = padRef.current
      if (!area || !pad) return
      const { getWord, onPress, onTouch, onRelease } = handlersRef.current

      const shownKeys = new Map<number, string>()
      const release = (letter: string) => {
        if (!Array.from(shownKeys.values()).includes(letter)) getKey(letter)?.classList.remove(style.pressedKey)
      }
      const fingers = new Fingers({
        getWord,
        getLayout: () => layoutRef.current,
        onLetter: onPress,
        onKey(id, letter) {
          const before = shownKeys.get(id)
          if (before === letter) return
          if (before) {
            shownKeys.delete(id)
            if (letter) release(before)
            else window.setTimeout(() => release(before), RELEASE_TIME)
          }
          if (!letter) return
          shownKeys.set(id, letter)
          getKey(letter)?.classList.add(style.pressedKey)
        },
      })

      const toPlace = ({ clientX, clientY }: { clientX: number; clientY: number }): [number, number] => {
        const { left, top } = pad.getBoundingClientRect()
        return [clientX - left, clientY - top]
      }
      const listen = (type: string, handler: (event: TouchEvent) => void) => {
        const listener = (event: Event) => {
          // The page neither scrolls nor zooms under the thumbs.
          if (event.cancelable) event.preventDefault()
          handler(event as TouchEvent)
        }
        area.addEventListener(type, listener, { passive: false })
        return () => area.removeEventListener(type, listener)
      }
      const stopListening = [
        listen('touchstart', ({ changedTouches, timeStamp }) => {
          lastTouchRef.current = performance.now()
          onTouch(timeStamp)
          for (const touch of Array.from(changedTouches)) fingers.down(touch.identifier, ...toPlace(touch), timeStamp)
        }),
        listen('touchmove', ({ changedTouches }) => {
          for (const touch of Array.from(changedTouches)) fingers.move(touch.identifier, ...toPlace(touch))
        }),
        listen('touchend', ({ changedTouches, timeStamp }) => {
          for (const touch of Array.from(changedTouches)) fingers.up(touch.identifier, timeStamp)
          onRelease()
        }),
        listen('touchcancel', ({ changedTouches }) => {
          for (const touch of Array.from(changedTouches)) fingers.cancel(touch.identifier)
        }),
      ]
      // The phone rings, or the user goes to another app. The finger never comes up here.
      const onHide = () => {
        if (!document.hidden) return
        for (const id of Array.from(shownKeys.keys())) fingers.cancel(id)
        fingers.clear()
      }
      document.addEventListener('visibilitychange', onHide)
      return () => {
        stopListening.forEach((stop) => stop())
        document.removeEventListener('visibilitychange', onHide)
      }
    }, [])

    // A keyboard that is connected to the phone, or the one of a computer that shows the page for phones.
    const hasLabelsRef = useRef(false)
    hasLabelsRef.current = labels !== undefined
    useEffect(() => {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
        const isInControl = (event.target as HTMLElement | null)?.closest?.('input, textarea, [role=dialog]')
        if (isInControl) return
        // The labels are for the places of the keys. Shift gives another letter there.
        const hangul = hasLabelsRef.current ? readHangulKey(event) : undefined
        const russian = layoutRef.current.alphabet === 'russian' ? readRussianKey(event)?.toLowerCase() : undefined
        const letter = hangul
          ? keyOfHangul(hangul)
          : russian
            ? toKeyLetter(russian)
            : readLetter(event.key, handlersRef.current.getWord().hasDigits)
        if (!letter) return
        handlersRef.current.onTouch(event.timeStamp)
        handlersRef.current.onPress(
          {
            letter,
            key: letter.toLowerCase(),
            isFacing: false,
            isRescued: false,
            isHardware: true,
            isAccented: !hangul && (russian ? russian !== letter : hasAccent(event.key)),
          },
          event.timeStamp,
        )
        handlersRef.current.onRelease()
      }
      window.addEventListener('keydown', onKeyDown)
      return () => window.removeEventListener('keydown', onKeyDown)
    }, [])

    const { unit, rowHeight, keys, rows } = layout
    return (
      <section
        ref={areaRef}
        aria-label={t('phone.keyboard')}
        className={`${style.keyboard} ${unit > MAX_COVERED_UNIT ? style.largeKeys : ''}`}
      >
        <div ref={padRef} className="relative" style={{ height: rowHeight * rows.length }}>
          {rows
            .join('')
            .split('')
            .map((letter) => {
              const label = (letter === nextKey && nextLabel) || (labels?.[letter] ?? letter)
              return (
                <div
                  key={letter}
                  role="button"
                  aria-label={label}
                  data-next={letter === nextKey || undefined}
                  data-edge={getEdge(rows, letter)}
                  data-twice={letter === nextKey ? twice : undefined}
                  className={style.key}
                  style={{ left: keys[letter].x - unit / 2, top: keys[letter].y - rowHeight / 2, width: unit, height: rowHeight }}
                  onClick={({ timeStamp }) => {
                    if (performance.now() - lastTouchRef.current < CLICK_TIME) return
                    handlersRef.current.onTouch(timeStamp)
                    handlersRef.current.onPress({ letter, key: letter, isFacing: false, isRescued: false }, timeStamp)
                    handlersRef.current.onRelease()
                  }}
                >
                  <span className={style.cap}>{label}</span>
                  <span className={style.bubble} aria-hidden="true">
                    {label}
                  </span>
                </div>
              )
            })}
        </div>
      </section>
    )
  },
)

Keyboard.displayName = 'Keyboard'

export default memo(Keyboard)
