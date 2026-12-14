import KeyEventHandler from '../KeyEventHandler'
import TextAreaHandler from '../TextAreaHandler'
import { currentDictInfoAtom } from '@/store'
import { useAtomValue } from 'jotai'
import type { FormEvent } from 'react'
import { useMemo } from 'react'

export default function InputHandler({
  updateInput,
  onImeText,
  force,
}: {
  updateInput: (updateObj: WordUpdateAction) => void
  onImeText?: () => void
  /** 强制指定输入方式：Markdown 单元内按加粗内容决定 */
  force?: 'keyboard' | 'textarea'
}) {
  const dictInfo = useAtomValue(currentDictInfoAtom)

  const handler = useMemo(() => {
    if (force === 'keyboard') {
      return <KeyEventHandler updateInput={updateInput} onImeText={onImeText} />
    }

    if (force === 'textarea') {
      return <TextAreaHandler updateInput={updateInput} />
    }

    switch (dictInfo.language) {
      case 'en':
      case 'de':
      case 'romaji':
        return <KeyEventHandler updateInput={updateInput} onImeText={onImeText} />
      default:
        return <TextAreaHandler updateInput={updateInput} />
    }
  }, [dictInfo.language, force, onImeText, updateInput])

  return <>{handler}</>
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
