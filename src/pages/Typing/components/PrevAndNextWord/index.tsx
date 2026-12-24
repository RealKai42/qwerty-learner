import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import Tooltip from '@/components/Tooltip'
import { activeDictationConfigAtom, currentDictInfoAtom, hotkeyConfigAtom } from '@/store'
import { withHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useCallback, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import IconPrev from '~icons/tabler/arrow-narrow-left'
import IconNext from '~icons/tabler/arrow-narrow-right'

export default function PrevAndNextWord({ type }: LastAndNextWordProps) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { words, index, isTransVisible } = useContext(CurrentWordContext)!
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const dispatch = useContext(TypingDispatchContext)!

  const wordDictationConfig = useAtomValue(activeDictationConfigAtom)
  const newIndex = index + (type === 'prev' ? -1 : 1)
  const word = words[newIndex]
  const hotkey = useAtomValue(hotkeyConfigAtom)[type === 'prev' ? 'prevWord' : 'nextWord']
  const currentLanguage = useAtomValue(currentDictInfoAtom).language

  const onClickWord = useCallback(() => {
    if (!word) return

    dispatch({ type: TypingStateActionType.STEP_WORD, direction: type })
  }, [type, dispatch, word])

  const headWord = useMemo(() => {
    if (!word) return ''

    const showWord = ['romaji', 'hapin'].includes(currentLanguage) ? word.notation : word.name

    if (type === 'prev') return showWord

    if (type === 'next') {
      return !wordDictationConfig.isOpen ? showWord : (showWord || '').replace(/./g, '_')
    }
  }, [word, currentLanguage, type, wordDictationConfig.isOpen])

  return (
    <>
      {word ? (
        <Tooltip content={withHotkey(t(type === 'prev' ? 'hotkeys.actions.prevWord' : 'hotkeys.actions.nextWord'), hotkey)}>
          <div
            onClick={onClickWord}
            className="flex max-w-xs cursor-pointer select-none items-center text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100"
          >
            {type === 'prev' && <IconPrev className="mr-3 shrink-0 grow-0 text-xl" />}

            <div className={`grow-1 flex w-full flex-col ${type === 'next' ? 'items-end text-right' : ''}`}>
              <p
                title={headWord}
                className={`line-clamp-1 break-all font-mono text-xl font-normal ${
                  !wordDictationConfig.isOpen ? 'tracking-normal' : 'tracking-wider'
                }`}
              >
                {headWord}
              </p>
              {isTransVisible && <p className="line-clamp-1 max-w-full text-sm font-normal">{word.trans.join('；')}</p>}
            </div>
            {type === 'next' && <IconNext className="ml-3 shrink-0 grow-0 text-xl" />}
          </div>
        </Tooltip>
      ) : (
        <div />
      )}
    </>
  )
}

export type LastAndNextWordProps = {
  /** 上一个单词还是下一个单词 */
  type: 'prev' | 'next'
}
