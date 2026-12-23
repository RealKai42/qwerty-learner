import KeyEventHandler from '../KeyEventHandler'
import TextAreaHandler from '../TextAreaHandler'
import { currentDictInfoAtom } from '@/store'
import { usesTextArea } from '@/utils/inputMethod'
import { useAtomValue } from 'jotai'
import type { FormEvent } from 'react'

export default function InputHandler({
  updateInput,
  onImeText,
}: {
  updateInput: (updateObj: WordUpdateAction) => void
  onImeText?: () => void
}) {
  const { language } = useAtomValue(currentDictInfoAtom)

  if (usesTextArea(language)) return <TextAreaHandler updateInput={updateInput} />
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
