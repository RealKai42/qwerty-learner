import type { ReadAloud } from '../useReadAloud'
import type { FlowLine } from './PhoneFlow'
import PhoneFlow from './PhoneFlow'
import type { PhoneTyper } from './PhoneTyper'
import { PHONE_ICON_BUTTON } from '@/components/phone/styles'
import useKeySounds from '@/hooks/useKeySounds'
import type { AfterPaint } from '@/pages/Typing/phone/AfterPaint'
import type { Press } from '@/pages/Typing/phone/Fingers'
import Keyboard from '@/pages/Typing/phone/Keyboard'
import type { KeyboardRef } from '@/pages/Typing/phone/Keyboard'
import { allowSound } from '@/pages/Typing/phone/allowSound'
import { usePhoneKeyboard } from '@/pages/Typing/phone/usePhoneKeyboard'
import { keySoundsConfigAtom } from '@/store'
import { hasPeekedOnPhoneAtom } from '@/store/phoneAtom'
import { useAtom, useAtomValue } from 'jotai'
import type { ReactNode } from 'react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import IconChevronLeft from '~icons/tabler/chevron-left'
import IconChevronRight from '~icons/tabler/chevron-right'
import IconVolume from '~icons/tabler/volume'

/** How long a wrong letter is on show, in milliseconds. */
const WRONG_TIME = 260

type PhoneTextPracticeProps = {
  typer: PhoneTyper
  /** What waits until the letter is on the screen. */
  later: AfterPaint
  getLine: (line: number) => FlowLine
  heading?: ReactNode
  /** One mark for each sentence. */
  dots: ReactNode
  /** The part that the user is in. */
  label: string
  /** Something to say at the start, in place of the label. */
  notice?: { text: string; actions: { name: string; onClick: () => void }[] }
  totals: ReactNode
  readAloud: ReadAloud
  onListen: () => void
  /** Missing at the first sentence. */
  onBack?: () => void
  /** Goes on, or leaves the sentence out. */
  onForward: () => void
}

/** The sentences right above the keys, for those of a dictionary and of an article. */
export default function PhoneTextPractice(props: PhoneTextPracticeProps) {
  const { typer, later, getLine, heading, dots, label, notice, totals, readAloud, onListen, onBack, onForward } = props
  const { t } = useTranslation()
  useSyncExternalStore(typer.subscribe, () => typer.place)
  const keyboardRef = useRef<KeyboardRef>(null)
  const { areaRef, layout, noteTouch, learn } = usePhoneKeyboard()
  const [playKeySound] = useKeySounds()
  const { isOpen: isKeySoundOpen, isOpenClickSound } = useAtomValue(keySoundsConfigAtom)
  const [hasPeeked, setHasPeeked] = useAtom(hasPeekedOnPhoneAtom)
  const wrongTimerRef = useRef(0)

  useEffect(() => {
    // Closing the page does not unmount anything, and without a frame, nothing would come after it.
    const flush = () => flushSync(() => later.flush())
    const onHide = () => document.hidden && flush()
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
      later.flush()
      window.clearTimeout(wrongTimerRef.current)
    }
  }, [later])

  const onPress = (press: Press, now: number) => {
    const { due } = typer.due
    const kind = typer.type(press, now)
    if (kind === 'right') {
      if (press.start && due) noteTouch(due, press.start)
      if (typer.isLineTyped) later.add(learn)
      return
    }
    if (kind !== 'wrong') return
    if (press.key) keyboardRef.current?.showWrong(press.key)
    later.add(() => navigator.vibrate?.(24))
    window.clearTimeout(wrongTimerRef.current)
    wrongTimerRef.current = window.setTimeout(() => typer.clearWrong(), WRONG_TIME)
  }

  const run = (action: () => void) => () => {
    // What the last key has done comes first.
    later.flush()
    action()
  }

  const { line, isLineTyped, wordsByLine } = typer
  const isLast = line === wordsByLine.length - 1
  const goOnText = t(isLast ? 'sentence.showResult' : 'sentence.nextLine')
  const hasTip = !hasPeeked && !isLineTyped && wordsByLine[line].some(({ isCovered }) => isCovered)
  return (
    <div
      ref={areaRef}
      className="flex min-h-0 flex-1 touch-manipulation select-none flex-col [-webkit-touch-callout:none]"
      data-testid="phone-practice"
    >
      <PhoneFlow typer={typer} getLine={getLine} heading={heading} onNext={run(onForward)} onPeek={() => setHasPeeked(true)} />
      <div className="shrink-0 px-5 pb-1.5 pt-1.5">
        {dots}
        <div className="-mr-3 flex h-11 items-center">
          <div role="status" className="flex min-w-0 flex-1 items-center text-[13px] leading-4 text-gray-500 dark:text-gray-400">
            <span className="line-clamp-2 min-w-0">{notice?.text ?? (hasTip ? t('phone.recallTip') : label)}</span>
            {notice?.actions.map(({ name, onClick }) => (
              <button
                key={name}
                type="button"
                className={`${PHONE_ICON_BUTTON} px-2 text-[13px] font-semibold !text-indigo-600 dark:!text-indigo-300 [@media(max-width:359px)]:hidden`}
                onClick={run(onClick)}
              >
                {name}
              </button>
            ))}
          </div>
          <button type="button" className={`${PHONE_ICON_BUTTON} min-w-[2.75rem]`} aria-label={t('sentence.readAloud')} onClick={onListen}>
            <IconVolume className="h-[22px] w-[22px]" />
          </button>
          <button
            type="button"
            className={`${PHONE_ICON_BUTTON} min-w-[2.75rem]`}
            aria-label={t('phone.prevLine')}
            disabled={!onBack}
            onClick={onBack && run(onBack)}
          >
            <IconChevronLeft className="h-[22px] w-[22px]" />
          </button>
          {isLineTyped ? (
            <button
              type="button"
              className={`${PHONE_ICON_BUTTON} min-w-[5rem] gap-0.5 text-[15px] font-semibold !text-indigo-600 dark:!text-indigo-300`}
              onClick={run(onForward)}
            >
              {goOnText}
              <IconChevronRight className="h-[18px] w-[18px]" />
            </button>
          ) : (
            // As wide as the button of a typed sentence, so that the others stay where they are.
            <span className="flex min-w-[5rem]">
              <button
                type="button"
                className={`${PHONE_ICON_BUTTON} min-w-[2.75rem]`}
                aria-label={t('sentence.settings.skip')}
                onClick={run(onForward)}
              >
                <IconChevronRight className="h-[22px] w-[22px]" />
              </button>
            </span>
          )}
        </div>
        <div className="[@media(max-height:600px)]:hidden">{totals}</div>
      </div>
      <Keyboard
        ref={keyboardRef}
        layout={layout}
        getWord={() => typer.due}
        onPress={onPress}
        onTouch={() =>
          later.add(() => {
            playKeySound()
            if (isKeySoundOpen && isOpenClickSound) navigator.vibrate?.(8)
          })
        }
        onRelease={() => {
          allowSound()
          readAloud.readPending()
        }}
      />
    </div>
  )
}
