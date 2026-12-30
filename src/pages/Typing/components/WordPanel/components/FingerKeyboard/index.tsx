import { KEY, NEXT_KEY, SPACE_HEIGHT, HEIGHT as USUAL_HEIGHT } from '../LetterKeyboard/keys'
import { ALL_ROWS, LETTER_ROWS, THUMB, findKey } from '@/utils/fingers'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

const HEIGHT = `${USUAL_HEIGHT} [@media(max-height:680px)]:h-6!`
const OTHER_KEY = 'key-cap text-muted-foreground'
const HOME_KEY = 'bg-brand-soft text-brand shadow-[inset_0_0_0_1px_var(--brand-line)]'
/** How far a row starts from the one with Q, in keys. */
const INDENTS = { number: -1.5, top: 0, home: 0.25, bottom: 0.75 }

/** A width in keys, without the gap after the last one. */
const keys = (count: number) => ({ width: `calc(var(--key) * ${count} - 6px)` })
const indent = (count: number) => ({ paddingLeft: `calc(var(--key) * ${count})` })

type FingerKeyboardProps = {
  /** The character that comes next. Nothing when there is none, or when the word is not to be given away. */
  nextChar: string | undefined
  /** In place of the finger, when the next key stays hidden. */
  note: string
  /** With the numbers, the signs and Shift. */
  isFull: boolean
}

/** Which key comes next, and which finger types it. */
function FingerKeyboard({ nextChar, note, isFull }: FingerKeyboardProps) {
  const { t } = useTranslation()
  const next = findKey(nextChar)
  const rows = isFull ? ALL_ROWS : LETTER_ROWS
  const indents = isFull ? [INDENTS.number, INDENTS.top, INDENTS.home, INDENTS.bottom] : [INDENTS.top, INDENTS.home, INDENTS.bottom]
  // With Shift, the bottom row begins further to the left.
  const start = isFull ? 1.5 : 0
  // The other hand holds Shift.
  const shiftHand = next?.isShifted ? (next.finger < 4 ? 'right' : 'left') : undefined

  let finger = note
  if (next) {
    const names = t('analysis.fingers', { returnObjects: true }) as string[]
    const getName = (index: number) => `${t(`analysis.hands.${index < 4 ? 0 : 1}`)}${names[index]}`
    finger = next.finger === THUMB ? t('fingerKeyboard.thumb') : getName(next.finger)
    if (shiftHand) finger = t('fingerKeyboard.withShift', { finger, other: getName(shiftHand === 'left' ? 0 : 7) })
  }

  const shift = (hand: 'left' | 'right') => (
    <span
      data-next={shiftHand === hand || undefined}
      className={`${KEY} ${HEIGHT} text-[11px] ${shiftHand === hand ? NEXT_KEY : OTHER_KEY}`}
      style={keys(2.25)}
    >
      Shift
    </span>
  )

  return (
    <div
      aria-hidden="true"
      data-testid="finger-keyboard"
      data-below-word
      // It does not fit in a window as narrow as that of a phone.
      className={`flex flex-col gap-1.5 text-[13px] select-none [--key:42px] max-[560px]:hidden [@media(max-height:740px)]:gap-1 [@media(max-height:740px)]:[--key:36px] ${
        isFull ? 'max-[720px]:[--key:36px] max-[640px]:[--key:34px]!' : ''
      }`}
      style={keys(isFull ? 14.5 : 10.75)}
    >
      {rows.map((row, index) => {
        const hasShift = isFull && index === rows.length - 1
        return (
          <div key={row} className="flex gap-1.5" style={indent(hasShift ? 0 : start + indents[index])}>
            {hasShift && shift('left')}
            {Array.from(row).map((key) => {
              const isNext = next?.key === key
              const isHome = !isNext && next?.homeKey === key
              return (
                <span
                  key={key}
                  data-next={isNext || undefined}
                  data-home={isHome || undefined}
                  className={`relative shrink-0 ${KEY} ${HEIGHT} ${isNext ? `${NEXT_KEY} font-semibold` : isHome ? HOME_KEY : OTHER_KEY}`}
                  style={keys(1)}
                >
                  {isNext && next.isShifted && !/[a-z]/.test(key) ? `${key} ${nextChar}` : key.toUpperCase()}
                  {/* The bumps that the fingers feel. */}
                  {(key === 'f' || key === 'j') && (
                    <span className="absolute bottom-1 h-[1.5px] w-[9px] rounded-full bg-current opacity-55" />
                  )}
                </span>
              )
            })}
            {hasShift && shift('right')}
          </div>
        )
      })}
      <div className="flex items-center gap-3.5" style={indent(start + 2.75)}>
        <span
          data-next={next?.key === ' ' || undefined}
          className={`shrink-0 ${KEY} ${SPACE_HEIGHT} ${next?.key === ' ' ? NEXT_KEY : OTHER_KEY}`}
          style={keys(5)}
        />
        <span
          data-testid="finger"
          className={`leading-none whitespace-nowrap ${next ? 'text-secondary-foreground' : 'text-muted-foreground'}`}
        >
          {finger}
        </span>
      </div>
    </div>
  )
}

export default memo(FingerKeyboard)
