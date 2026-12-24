import KeyEventHandler from '../KeyEventHandler'
import TextAreaHandler from '../TextAreaHandler'
import { CurrentWordContext } from '@/pages/Typing/store'
import { currentDictInfoAtom } from '@/store'
import { usesTextArea } from '@/utils/inputMethod'
import { useAtomValue } from 'jotai'
import type { FormEvent } from 'react'
import { memo, useContext, useEffect, useState } from 'react'

function InputHandler({ updateInput, onImeText }: { updateInput: (updateObj: WordUpdateAction) => void; onImeText?: () => void }) {
  const { language } = useAtomValue(currentDictInfoAtom)

  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping } = useContext(CurrentWordContext)!
  // An input method works only in a text field. Without one, its keys arrive as letters.
  const [avoidedIme, setAvoidedIme] = useState<{ readKeys: number }>()
  // The text area comes back after a pause, because other keyboards need it for some characters.
  useEffect(() => {
    if (!isTyping) setAvoidedIme(undefined)
  }, [isTyping, language])

  if (usesTextArea(language) && !avoidedIme) {
    return <TextAreaHandler updateInput={updateInput} onImeStart={(readKeys) => setAvoidedIme({ readKeys })} />
  }
  return <KeyEventHandler readKeys={avoidedIme?.readKeys} updateInput={updateInput} onImeText={onImeText} />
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

export default memo(InputHandler)
