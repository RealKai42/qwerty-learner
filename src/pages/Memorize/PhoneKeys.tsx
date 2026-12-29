import KeyRow from '@/components/phone/KeyRow'
import Keyboard from '@/pages/Typing/phone/Keyboard'
import type { WordTyping } from '@/pages/Typing/phone/WordTyping'
import { allowSound } from '@/pages/Typing/phone/allowSound'
import { usePhoneKeyboard } from '@/pages/Typing/phone/usePhoneKeyboard'
import { keySoundsConfigAtom } from '@/store'
import { useAtomValue } from 'jotai'
import type { ReactNode } from 'react'

type PhoneKeysProps = {
  typing: WordTyping
  progress: ReactNode
  onPress: (letter: string, now: number, isFacing: boolean, isTouched: boolean) => void
  playKeySound: () => void
  actions: ReactNode
  extra: ReactNode
  /** The card above the keys. */
  children: ReactNode
}

/** A card with a word to type, on a phone: the card, and the keys of the site under it. */
export default function PhoneKeys({ typing, progress, onPress, playKeySound, actions, extra, children }: PhoneKeysProps) {
  const { areaRef, layout } = usePhoneKeyboard()
  const { isOpen, isOpenClickSound } = useAtomValue(keySoundsConfigAtom)
  return (
    <div ref={areaRef} className="-mx-column flex min-h-0 flex-1 touch-manipulation flex-col select-none [-webkit-touch-callout:none]">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-column">{children}</div>
      <KeyRow actions={actions} progress={progress}>
        {extra}
      </KeyRow>
      <Keyboard
        layout={layout}
        getWord={() => typing}
        onPress={({ letter, isFacing, isHardware }, now) => letter && onPress(letter, now, isFacing, !isHardware)}
        onTouch={() => {
          playKeySound()
          if (isOpen && isOpenClickSound) navigator.vibrate?.(8)
        }}
        onRelease={allowSound}
      />
    </div>
  )
}
