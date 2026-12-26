import type { ReadAloud } from '../useReadAloud'
import type { FlowLine } from './PhoneFlow'
import PhoneFlow from './PhoneFlow'
import type { PhoneTyper } from './PhoneTyper'
import UndoToast from '@/components/UndoToast'
import KeyRow, { RowButton } from '@/components/phone/KeyRow'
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
  /** How the sentences are typed, and what changes it. */
  action: ReactNode
  /** Something to say at the start. */
  notice?: { text: string; actions: { name: string; onClick: () => void }[] }
  readAloud: ReadAloud
  onListen: () => void
  /** Missing at the first sentence. */
  onBack?: () => void
  /** Goes on, or leaves the sentence out. */
  onForward: () => void
}

/** The sentences right above the keys, for those of a dictionary and of an article. */
export default function PhoneTextPractice(props: PhoneTextPracticeProps) {
  const { typer, later, getLine, heading, dots, action, notice, readAloud, onListen, onBack, onForward } = props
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
  const message = notice ?? (hasTip ? { text: t('phone.recallTip'), actions: [] } : undefined)
  const [messageAction] = message?.actions ?? []
  const toast = message && (
    <UndoToast text={message.text} action={messageAction?.name} onUndo={messageAction && run(messageAction.onClick)} />
  )
  return (
    <div
      ref={areaRef}
      className="flex min-h-0 flex-1 touch-manipulation select-none flex-col [-webkit-touch-callout:none]"
      data-testid="phone-practice"
    >
      <PhoneFlow typer={typer} getLine={getLine} heading={heading} onNext={run(onForward)} onPeek={() => setHasPeeked(true)} />
      <KeyRow actions={action} progress={dots} toast={toast}>
        <div className="flex gap-1.5">
          <RowButton label={t('sentence.readAloud')} onClick={onListen}>
            {t('phone.row.listen')}
          </RowButton>
          <RowButton label={t('phone.prevLine')} disabled={!onBack} onClick={onBack ? run(onBack) : undefined}>
            {t('phone.row.prev')}
          </RowButton>
          <RowButton
            isMain={isLineTyped}
            label={isLineTyped ? undefined : `${goOnText} ${t('sentence.settings.skip')}`}
            onClick={run(onForward)}
          >
            {goOnText}
          </RowButton>
        </div>
      </KeyRow>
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
