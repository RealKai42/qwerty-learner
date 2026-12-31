import { CurrentWordContext, TypingDispatchContext, TypingStateActionType } from '../../store'
import Tooltip from '@/components/Tooltip'
import { activeDictationConfigAtom, currentDictInfoAtom, hotkeyConfigAtom, isLetterCountHiddenAtom } from '@/store'
import { getMeaning } from '@/utils/examAnswers'
import { drawHidden, getPlainWord, getTextLang } from '@/utils/writtenWord'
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
  const isLineOnly = useAtomValue(isLetterCountHiddenAtom) && type === 'next'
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

    const showWord = getPlainWord(word, currentLanguage)

    if (type === 'prev') return showWord

    if (type === 'next') {
      return !wordDictationConfig.isOpen ? showWord : drawHidden(showWord)
    }
  }, [word, currentLanguage, type, wordDictationConfig.isOpen])

  return (
    <>
      {word ? (
        <Tooltip content={t(type === 'prev' ? 'hotkeys.actions.prevWord' : 'hotkeys.actions.nextWord')} hotkey={hotkey}>
          <div
            onClick={onClickWord}
            className="flex max-w-xs cursor-pointer items-center text-muted-foreground transition-colors select-none hover:text-foreground"
          >
            {type === 'prev' && <IconPrev className="mr-3 shrink-0 grow-0 text-xl" />}

            <div className={`flex w-full flex-col ${type === 'next' ? 'items-end text-right' : ''}`}>
              <p
                title={isLineOnly ? undefined : headWord}
                lang={getTextLang(currentLanguage)}
                className={`line-clamp-1 font-mono text-xl font-normal break-all ${
                  !wordDictationConfig.isOpen ? 'tracking-normal' : 'tracking-wider'
                }`}
              >
                {isLineOnly ? <span className="inline-block w-[4em] border-b border-current" /> : headWord}
              </p>
              {/* What a typed word means gives nothing away any more, and it is what the user wants to know then. */}
              {(type === 'prev' || (isTransVisible && !wordDictationConfig.isListening)) && (
                <p className="line-clamp-1 max-w-full text-sm font-normal">
                  {getMeaning(word, currentLanguage, type === 'next' && wordDictationConfig.isOpen)}
                </p>
              )}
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
