import type { WordUpdateAction } from '../InputHandler'
import InputHandler from '../InputHandler'
import Letter from './Letter'
import Notation from './Notation'
import SaveWord from './SaveWord'
import { TipAlert } from './TipAlert'
import style from './index.module.css'
import { initialWordState } from './type'
import type { WordState } from './type'
import Tooltip from '@/components/Tooltip'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { EXPLICIT_SPACE } from '@/constants'
import useKeySounds from '@/hooks/useKeySounds'
import { isRepeatSpacePending } from '@/pages/Typing/repeatSpace'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import {
  currentChapterAtom,
  currentDictInfoAtom,
  isIgnoreCaseAtom,
  isKunreiShikiEnabledAtom,
  isShowAnswerOnHoverAtom,
  isTextSelectableAtom,
  pronunciationIsOpenAtom,
  wordDictationConfigAtom,
} from '@/store'
import type { Word } from '@/typings'
import { CTRL, getUtcStringForMixpanel, isImeText, straightenQuotes } from '@/utils'
import { useSaveWordRecord } from '@/utils/db'
import { hepburnToKunreiShiki, matchRomajiInput } from '@/utils/kana'
import { useAtomValue } from 'jotai'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useImmer } from 'use-immer'

const vowelLetters = ['A', 'E', 'I', 'O', 'U']

function getHeadword(word: Word, isKunreiShiki: boolean): string {
  try {
    const headword = word.name.replace(/ /g, EXPLICIT_SPACE).replace(/…/g, '..')
    return isKunreiShiki ? hepburnToKunreiShiki(headword) : headword
  } catch (e) {
    console.error('word.name is not a string', word)
    return ''
  }
}

export default function WordComponent({ word, onFinish }: { word: Word; onFinish: () => void }) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const [wordState, setWordState] = useImmer<WordState>(structuredClone(initialWordState))

  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  const isIgnoreCase = useAtomValue(isIgnoreCaseAtom)
  const isShowAnswerOnHover = useAtomValue(isShowAnswerOnHoverAtom)
  const saveWordRecord = useSaveWordRecord()
  // const wordLogUploader = useMixPanelWordLogUploader(state)
  const [playKeySound, playBeepSound, playHintSound] = useKeySounds()
  const pronunciationIsOpen = useAtomValue(pronunciationIsOpenAtom)
  const [isHoveringWord, setIsHoveringWord] = useState(false)
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const currentLanguageCategory = useAtomValue(currentDictInfoAtom).languageCategory
  const isKunreiShikiEnabled = useAtomValue(isKunreiShikiEnabledAtom)
  const currentChapter = useAtomValue(currentChapterAtom)

  const [showTipAlert, setShowTipAlert] = useState(false)
  const [showImeTip, setShowImeTip] = useState(false)
  const imeTipTimerRef = useRef<number>()
  // These languages are typed in Latin or ASCII. A CJK IME character is noise
  // unless the word itself asks for that character. Chinese and Japanese answers are not in this set.
  const guardImeNoise = currentLanguage === 'en' || currentLanguage === 'de' || currentLanguage === 'romaji' || currentLanguage === 'code'

  const showImeTipForAWhile = useCallback(() => {
    setShowImeTip(true)
    window.clearTimeout(imeTipTimerRef.current)
    imeTipTimerRef.current = window.setTimeout(() => setShowImeTip(false), 4000)
  }, [])

  useEffect(() => {
    return () => window.clearTimeout(imeTipTimerRef.current)
  }, [])
  const wordPronunciationIconRef = useRef<WordPronunciationIconRef>(null)
  const saveWordRecordRef = useRef(saveWordRecord)
  saveWordRecordRef.current = saveWordRecord
  const pendingRecordRef = useRef({
    word: word.name,
    wrongCount: 0,
    letterTimeArray: [] as number[],
    letterMistake: {} as WordState['letterMistake'],
    saved: false,
  })
  const savePendingRecord = () => {
    const pending = pendingRecordRef.current
    if (pending.saved || pending.wrongCount <= 0) return
    pending.saved = true
    saveWordRecordRef.current({
      word: pending.word,
      wrongCount: pending.wrongCount,
      letterTimeArray: pending.letterTimeArray.slice(),
      letterMistake: structuredClone(pending.letterMistake),
    })
  }

  useEffect(() => {
    const pending = pendingRecordRef.current
    if (pending.word !== word.name) {
      pendingRecordRef.current = {
        word: word.name,
        wrongCount: 0,
        letterTimeArray: [],
        letterMistake: {},
        saved: false,
      }
      return
    }

    pendingRecordRef.current = {
      word: word.name,
      wrongCount: wordState.wrongCount,
      letterTimeArray: wordState.letterTimeArray,
      letterMistake: wordState.letterMistake,
      saved: pending.saved,
    }
  })

  useEffect(() => {
    return () => {
      savePendingRecord()
    }
  }, [state.chapterData.index, word.name])

  useEffect(() => {
    // Skipping the last word finishes the chapter without changing its name.
    if (!state.isFinished) return
    savePendingRecord()
  }, [state.isFinished])

  useEffect(() => {
    // run only when word changes
    const headword = getHeadword(word, currentLanguage === 'romaji' && isKunreiShikiEnabled)
    const newWordState = structuredClone(initialWordState)
    newWordState.displayWord = headword
    newWordState.letterStates = new Array(headword.length).fill('normal')
    newWordState.startTime = getUtcStringForMixpanel()
    newWordState.randomLetterVisible = headword.split('').map(() => Math.random() > 0.4)
    setWordState(newWordState)
  }, [word, setWordState, currentLanguage, isKunreiShikiEnabled])

  const updateInput = useCallback(
    (updateAction: WordUpdateAction) => {
      switch (updateAction.type) {
        case 'add':
          // The key that restarted the chapter is not the first letter.
          if (updateAction.value === ' ' && isRepeatSpacePending()) {
            updateAction.event.preventDefault()
            return
          }

          if (wordState.hasWrong) return

          if (updateAction.value === ' ') {
            updateAction.event.preventDefault()
            setWordState((state) => {
              state.inputWord = state.inputWord + EXPLICIT_SPACE
            })
          } else {
            setWordState((state) => {
              state.inputWord = state.inputWord + updateAction.value
            })
          }
          break

        default:
          console.warn('unknown update type', updateAction)
      }
    },
    [wordState.hasWrong, setWordState],
  )

  const handleUpdateInput = useCallback(
    (action: WordUpdateAction) => {
      if (action.type !== 'add' || !guardImeNoise) {
        updateInput(action)
        return
      }

      // Curly quotes still complete don't / it's. Other IME text is not a mistake.
      const value = straightenQuotes(action.value)
      if (isImeText(value)) {
        const start = wordState.inputWord.length
        const expected = wordState.displayWord.slice(start, start + value.length)
        const same = isIgnoreCase ? expected.toLowerCase() === value.toLowerCase() : expected === value
        if (!same) {
          showImeTipForAWhile()
          return
        }
      }

      setShowImeTip(false)
      updateInput(value === action.value ? action : { ...action, value })
    },
    [guardImeNoise, isIgnoreCase, showImeTipForAWhile, updateInput, wordState.displayWord, wordState.inputWord.length],
  )

  const handleHoverWord = useCallback((checked: boolean) => {
    setIsHoveringWord(checked)
  }, [])

  useHotkeys(
    'tab',
    () => {
      handleHoverWord(true)
    },
    { enableOnFormTags: true, preventDefault: true },
    [],
  )

  useHotkeys(
    'tab',
    () => {
      handleHoverWord(false)
    },
    { enableOnFormTags: true, keyup: true, preventDefault: true },
    [],
  )
  useHotkeys(
    'ctrl+j',
    () => {
      if (state.isTyping) {
        wordPronunciationIconRef.current?.play()
      }
    },
    [state.isTyping],
    { enableOnFormTags: true, preventDefault: true },
  )

  const getLetterVisible = useCallback(
    (index: number) => {
      if (wordState.letterStates[index] === 'correct' || (isShowAnswerOnHover && isHoveringWord)) return true

      if (wordDictationConfig.isOpen) {
        if (wordDictationConfig.type === 'hideAll') return false

        const letter = wordState.displayWord[index]
        if (wordDictationConfig.type === 'hideVowel') {
          return vowelLetters.includes(letter.toUpperCase()) ? false : true
        }
        if (wordDictationConfig.type === 'hideConsonant') {
          return vowelLetters.includes(letter.toUpperCase()) ? true : false
        }
        if (wordDictationConfig.type === 'randomHide') {
          return wordState.randomLetterVisible[index]
        }
      }
      return true
    },
    [
      isHoveringWord,
      isShowAnswerOnHover,
      wordDictationConfig.isOpen,
      wordDictationConfig.type,
      wordState.displayWord,
      wordState.letterStates,
      wordState.randomLetterVisible,
    ],
  )

  useEffect(() => {
    const inputLength = wordState.inputWord.length
    /**
     * TODO: 当用户输入错误时，会报错
     * Cannot update a component (`App`) while rendering a different component (`WordComponent`). To locate the bad setState() call inside `WordComponent`, follow the stack trace as described in https://reactjs.org/link/setstate-in-render
     * 目前不影响生产环境，猜测是因为开发环境下 react 会两次调用 useEffect 从而展示了这个 warning
     * 但这终究是一个 bug，需要修复
     */
    if (wordState.hasWrong || inputLength === 0 || wordState.displayWord.length === 0) {
      return
    }

    const inputChar = wordState.inputWord[inputLength - 1]
    const correctChar = wordState.displayWord[inputLength - 1]
    let isEqual = false
    if (inputChar != undefined && correctChar != undefined) {
      isEqual = isIgnoreCase ? inputChar.toLowerCase() === correctChar.toLowerCase() : inputChar === correctChar
    }

    // Match against the word itself. The displayed word follows the spelling typed so far.
    const matchedSpelling =
      currentLanguage === 'romaji' ? matchRomajiInput(getHeadword(word, isKunreiShikiEnabled), wordState.inputWord, isIgnoreCase) : null
    if (currentLanguage === 'romaji') isEqual = matchedSpelling !== null
    const displayWord = matchedSpelling ?? wordState.displayWord

    if (isEqual) {
      // 输入正确时
      setWordState((state) => {
        if (matchedSpelling !== null) {
          state.displayWord = matchedSpelling
          state.letterStates = matchedSpelling.split('').map((_, index) => (index < inputLength ? 'correct' : 'normal'))
          while (state.randomLetterVisible.length < matchedSpelling.length) {
            state.randomLetterVisible.push(Math.random() > 0.4)
          }
        }
        state.letterTimeArray.push(Date.now())
        state.correctCount += 1
      })

      if (inputLength >= displayWord.length) {
        // 完成输入时
        setWordState((state) => {
          state.letterStates[inputLength - 1] = 'correct'
          state.isFinished = true
          state.endTime = getUtcStringForMixpanel()
        })
        playHintSound()
      } else {
        setWordState((state) => {
          state.letterStates[inputLength - 1] = 'correct'
        })
        playKeySound()
      }

      dispatch({ type: TypingStateActionType.REPORT_CORRECT_WORD })
    } else {
      // 出错时
      playBeepSound()
      setWordState((state) => {
        state.letterStates[inputLength - 1] = 'wrong'
        state.hasWrong = true
        state.hasMadeInputWrong = true
        state.wrongCount += 1
        state.letterTimeArray = []

        if (state.letterMistake[inputLength - 1]) {
          state.letterMistake[inputLength - 1].push(inputChar)
        } else {
          state.letterMistake[inputLength - 1] = [inputChar]
        }

        const currentState = JSON.parse(JSON.stringify(state))
        dispatch({ type: TypingStateActionType.REPORT_WRONG_WORD, payload: { letterMistake: currentState.letterMistake } })
      })

      if (currentChapter === 0 && state.chapterData.index === 0 && wordState.wrongCount >= 3) {
        setShowTipAlert(true)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordState.inputWord])

  useEffect(() => {
    if (wordState.hasWrong) {
      const timer = setTimeout(() => {
        setWordState((state) => {
          state.inputWord = ''
          state.letterStates = new Array(state.letterStates.length).fill('normal')
          state.hasWrong = false
        })
      }, 300)

      return () => {
        clearTimeout(timer)
      }
    }
  }, [wordState.hasWrong, setWordState])

  useEffect(() => {
    if (!wordState.isFinished) return

    dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: true })
    const pending = pendingRecordRef.current
    if (!pending.saved) {
      pending.saved = true
      saveWordRecord({
        word: word.name,
        wrongCount: wordState.wrongCount,
        letterTimeArray: wordState.letterTimeArray,
        letterMistake: wordState.letterMistake,
      })
    }
    onFinish()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordState.isFinished])

  useEffect(() => {
    if (wordState.wrongCount >= 4) {
      dispatch({ type: TypingStateActionType.SET_IS_SKIP, payload: true })
    }
  }, [wordState.wrongCount, dispatch])

  return (
    <>
      <InputHandler updateInput={handleUpdateInput} onImeText={showImeTipForAWhile} />
      <div
        lang={currentLanguageCategory !== 'code' ? currentLanguageCategory : 'en'}
        className="flex flex-col items-center justify-center pb-1 pt-4"
      >
        {['romaji', 'hapin'].includes(currentLanguage) && word.notation && <Notation notation={word.notation} />}
        <div
          className={`tooltip-info relative w-fit bg-transparent p-0 leading-normal shadow-none dark:bg-transparent ${
            wordDictationConfig.isOpen ? 'tooltip' : ''
          }`}
          data-tip="按 Tab 快捷键显示完整单词"
        >
          <div
            onMouseEnter={() => handleHoverWord(true)}
            onMouseLeave={() => handleHoverWord(false)}
            className={`flex items-center ${isTextSelectable && 'select-all'} justify-center ${wordState.hasWrong ? style.wrong : ''}`}
          >
            {wordState.displayWord.split('').map((t, index) => {
              return <Letter key={`${index}-${t}`} letter={t} visible={getLetterVisible(index)} state={wordState.letterStates[index]} />
            })}
          </div>
          {pronunciationIsOpen && (
            <div className="absolute -right-12 top-1/2 h-9 w-9 -translate-y-1/2 transform ">
              <Tooltip content={`快捷键${CTRL} + J`}>
                <WordPronunciationIcon
                  word={word}
                  lang={currentLanguage}
                  autoPlay={state.isTyping}
                  ref={wordPronunciationIconRef}
                  className="h-full w-full"
                />
              </Tooltip>
            </div>
          )}
          <SaveWord
            word={word}
            className={`absolute ${pronunciationIsOpen ? '-right-[5.5rem]' : '-right-12'} top-1/2 h-9 w-9 -translate-y-1/2 transform`}
          />
        </div>
      </div>
      <TipAlert className="fixed bottom-10 right-3" show={showTipAlert} setShow={setShowTipAlert} />
      <TipAlert
        className="fixed bottom-10 left-4"
        show={showImeTip}
        setShow={setShowImeTip}
        title="请关闭输入法"
        description="这次输入已忽略，不计错，练习也不会暂停。"
      />
    </>
  )
}
