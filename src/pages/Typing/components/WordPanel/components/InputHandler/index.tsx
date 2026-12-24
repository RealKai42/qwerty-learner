import KeyEventHandler from '../KeyEventHandler'
import TextAreaHandler from '../TextAreaHandler'
import { TypingContext } from '@/pages/Typing/store'
import { currentDictInfoAtom } from '@/store'
import { usesTextArea } from '@/utils/inputMethod'
import { useAtomValue } from 'jotai'
import type { FormEvent } from 'react'
import { useContext, useEffect, useState } from 'react'

export default function InputHandler({
  updateInput,
  onImeText,
}: {
  updateInput: (updateObj: WordUpdateAction) => void
  onImeText?: () => void
}) {
  const { language } = useAtomValue(currentDictInfoAtom)

  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  // An input method works only in a text field. Without one, its keys arrive as letters.
  const [isAvoidingIme, setIsAvoidingIme] = useState(false)
  // The text area comes back after a pause, because other keyboards need it for some characters.
  useEffect(() => {
    if (!state.isTyping) setIsAvoidingIme(false)
  }, [state.isTyping, language])

  if (usesTextArea(language) && !isAvoidingIme) {
    return <TextAreaHandler updateInput={updateInput} onImeStart={() => setIsAvoidingIme(true)} />
  }
  return <KeyEventHandler updateInput={updateInput} onImeText={onImeText} />
}
export type WordUpdateAction = WordAddAction | WordDeleteAction | WordCompositionAction

export type WordAddAction = {
  type: 'add'
  value: string
  event: FormEvent<HTMLTextAreaElement> | KeyboardEvent
}

export type WordDeleteAction = {
  type: 'delete'
  length: number
}

// composition api is not ready yet
export type WordCompositionAction = {
  type: 'composition'
  value: string
}
