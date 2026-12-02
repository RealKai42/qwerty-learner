import type { WordUpdateAction } from '../InputHandler'
import InputHandler from '../InputHandler'
import Letter from './Letter'
import Notation from './Notation'
import { TipAlert } from './TipAlert'
import style from './index.module.css'
import { initialWordState } from './type'
import type { WordState } from './type'
import Tooltip from '@/components/Tooltip'
import type { WordPronunciationIconRef } from '@/components/WordPronunciationIcon'
import { WordPronunciationIcon } from '@/components/WordPronunciationIcon'
import { EXPLICIT_SPACE } from '@/constants'
import { applyCleanCompletion, applyError, normalizeWordStats } from '@/core/practice/level'
import { useDictLookup } from '@/hooks/useDictLookup'
import useKeySounds from '@/hooks/useKeySounds'
import useChunkedSpeech from '@/pages/Center/hooks/useChunkedSpeech'
import { isRepeatSpacePending } from '@/pages/Typing/repeatSpace'
import { TypingContext, TypingStateActionType } from '@/pages/Typing/store'
import {
  currentChapterAtom,
  currentDictInfoAtom,
  isIgnoreCaseAtom,
  isMarkdownPracticeAtom,
  isShowAnswerOnHoverAtom,
  isTextSelectableAtom,
  isWordListCenterOpenAtom,
  listPracticeAtom,
  markdownPracticeAtom,
  mdMistakeNoticeAtom,
  mdMistakeTargetListAtom,
  mdRecentMistakesAtom,
  mdVerifyAtom,
  pronunciationIsOpenAtom,
  typingRecentMistakesAtom,
  typingUndoNoticeAtom,
  typingVerifyAtom,
  wordDictationConfigAtom,
  wrongWordsPracticeConfigAtom,
} from '@/store'
import type { MarkdownWordMeta, Word } from '@/typings'
import { CTRL, getUTCUnixTimestamp, getUtcStringForMixpanel, isImeText, straightenQuotes } from '@/utils'
import { db, useSaveWordRecord } from '@/utils/db'
import { captureMistakeContent, getOrCreateWordListByName, removeWordFromWordList } from '@/utils/db/word-list'
import { buildSinglePracticeWordSource } from '@/utils/markdown/parser'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useImmer } from 'use-immer'

const vowelLetters = ['A', 'E', 'I', 'O', 'U']

export default function WordComponent({
  word,
  onFinish,
  variant = 'default',
}: {
  word: Word
  onFinish: () => void
  /** inline 用于 Markdown 单元内的嵌入式练习 */
  variant?: 'default' | 'inline'
}) {
  const isInline = variant === 'inline'
  const inlineInputMode = isInline ? (isImeText(word.name) ? 'textarea' : 'keyboard') : undefined
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const [wordState, setWordState] = useImmer<WordState>(structuredClone(initialWordState))

  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)

  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const mdMistakeTargetListId = useAtomValue(mdMistakeTargetListAtom)
  const mdVerify = useAtomValue(mdVerifyAtom)
  const typingVerify = useAtomValue(typingVerifyAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const setMdRecentMistakes = useSetAtom(mdRecentMistakesAtom)
  const setMdVerify = useSetAtom(mdVerifyAtom)
  const setMdMistakeNotice = useSetAtom(mdMistakeNoticeAtom)
  const setTypingRecentMistakes = useSetAtom(typingRecentMistakesAtom)
  const setTypingVerify = useSetAtom(typingVerifyAtom)
  const setTypingUndoNotice = useSetAtom(typingUndoNoticeAtom)
  const wrongWordsPracticeConfig = useAtomValue(wrongWordsPracticeConfigAtom)
  const dictLookup = useDictLookup()
  const { speakChunks } = useChunkedSpeech()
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

  // MD 单词发音结束后，把所在的句子也读一遍（帮助记忆语境）
  const handleWordAudioEnd = useCallback(() => {
    const markdown = (word as { markdown?: MarkdownWordMeta }).markdown
    if (!markdown) return
    const sentence = markdown.unitSource.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
    if (!sentence) return
    speakChunks([sentence], { lang: currentLanguage === 'en' ? 'en-US' : 'en-US', rate: 1 })
  }, [currentLanguage, speakChunks, word])
  const currentChapter = useAtomValue(currentChapterAtom)
  const isWordListCenterOpen = useAtomValue(isWordListCenterOpenAtom)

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
    if ('retry' in word && (word as { retry?: boolean }).retry) return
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
    let headword = ''
    try {
      headword = word.name.replace(new RegExp(' ', 'g'), EXPLICIT_SPACE)
      headword = headword.replace(new RegExp('…', 'g'), '..')
    } catch (e) {
      console.error('word.name is not a string', word)
      headword = ''
    }

    const newWordState = structuredClone(initialWordState)
    newWordState.displayWord = headword
    newWordState.letterStates = new Array(headword.length).fill('normal')
    newWordState.startTime = getUtcStringForMixpanel()
    newWordState.randomLetterVisible = headword.split('').map(() => Math.random() > 0.4)
    setWordState(newWordState)
  }, [word, setWordState])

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
    { enableOnFormTags: true, preventDefault: true, enabled: !isWordListCenterOpen },
    [isWordListCenterOpen],
  )

  useHotkeys(
    'tab',
    () => {
      handleHoverWord(false)
    },
    { enableOnFormTags: true, keyup: true, preventDefault: true, enabled: !isWordListCenterOpen },
    [isWordListCenterOpen],
  )
  useHotkeys(
    'ctrl+j',
    () => {
      if (state.isTyping) {
        wordPronunciationIconRef.current?.play()
      }
    },
    [state.isTyping, isWordListCenterOpen],
    { enableOnFormTags: true, preventDefault: true, enabled: !isWordListCenterOpen },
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

    if (isEqual) {
      // 输入正确时
      setWordState((state) => {
        state.letterTimeArray.push(Date.now())
        state.correctCount += 1
      })

      if (inputLength >= wordState.displayWord.length) {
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
      // 先把新的错字表算出来，dispatch 必须放在 updater 外面：
      // React 严格模式会重复调用 updater，副作用写在里面会导致错误次数翻倍。
      const nextLetterMistake = {
        ...wordState.letterMistake,
        [inputLength - 1]: [...(wordState.letterMistake[inputLength - 1] ?? []), inputChar],
      }

      setWordState((state) => {
        state.letterStates[inputLength - 1] = 'wrong'
        state.hasWrong = true
        state.hasMadeInputWrong = true
        state.wrongCount += 1
        state.letterTimeArray = []
        state.letterMistake = nextLetterMistake
      })

      dispatch({
        type: TypingStateActionType.REPORT_WRONG_WORD,
        payload: { letterMistake: nextLetterMistake, appendWrongWords: wrongWordsPracticeConfig.isOpen },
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

    // 验证删除：答对 → 删条目；答错 → 保留。验证期间不写任何记录。
    if (isMarkdownPractice && mdVerify && mdVerify.index === state.chapterData.index) {
      const clean = wordState.wrongCount === 0
      const verify = mdVerify
      void (async () => {
        if (clean) {
          await removeWordFromWordList(verify.listId, verify.word)
          setMdRecentMistakes((old) =>
            old.filter((item) => !(item.listId === verify.listId && item.word === verify.word && item.index === verify.index)),
          )
          setMdMistakeNotice(`已删除「${verify.word}」`)
        } else {
          setMdMistakeNotice('验证未通过，未删除')
        }
        setMdVerify(null)
        dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: verify.previousIndex } })
        dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: false })
      })()
      return
    }

    // typing 撤销错题：答对 → 删除该条 wordRecord；答错 → 保留
    if (!isMarkdownPractice && typingVerify && typingVerify.index === state.chapterData.index) {
      const clean = wordState.wrongCount === 0
      const verify = typingVerify
      void (async () => {
        if (clean) {
          await db.wordRecords.delete(verify.recordId)
          setTypingRecentMistakes((old) => old.filter((item) => item.recordId !== verify.recordId))
          setTypingUndoNotice(`已撤销「${verify.word}」`)
        } else {
          setTypingUndoNotice('验证未通过，未撤销')
        }
        setTypingVerify(null)
        dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: verify.previousIndex } })
        dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: false })
      })()
      return
    }

    const pending = pendingRecordRef.current
    if (!pending.saved) {
      pending.saved = true
      const wordIndex = state.chapterData.index
      const wordName = word.name
      const wrongCount = wordState.wrongCount
      void saveWordRecord({
        word: wordName,
        wrongCount,
        letterTimeArray: wordState.letterTimeArray,
        letterMistake: wordState.letterMistake,
      }).then((recordId) => {
        if (recordId && recordId > 0 && wrongCount > 0) {
          setTypingRecentMistakes((old) => [{ word: wordName, recordId, index: wordIndex, time: Date.now() }, ...old].slice(0, 5))
        }
      })
    }

    // MD 错题：写入列表（单元上下文，只高亮该词），不写 wordRecords
    const markdownMeta = (word as { markdown?: MarkdownWordMeta }).markdown
    if (isMarkdownPractice && wordState.wrongCount > 0 && markdownMeta) {
      const markdown = markdownMeta
      const wordName = word.name
      const wordIndex = state.chapterData.index
      const targetListId = mdMistakeTargetListId
      const sourceName = markdownPractice?.name ?? 'Markdown 练习'
      const documentId = String(markdownPractice?.listId ?? '')
      void (async () => {
        try {
          const listId = targetListId > 0 ? targetListId : await getOrCreateWordListByName('错题本')
          const content = buildSinglePracticeWordSource(markdown.unitSource, markdown.boldIndex)
          if (!content) return
          await captureMistakeContent({ listId, word: wordName, content, source: sourceName, documentId })
          setMdRecentMistakes((old) => [{ word: wordName, listId, index: wordIndex, time: Date.now() }, ...old].slice(0, 5))
        } catch (error) {
          console.error(error)
        }
      })()
    }

    // 词单练习：按本次是否零错误更新条目的活跃等级
    const entryId = (word as { entryId?: number }).entryId
    if (listPractice && entryId !== undefined && !isMarkdownPractice) {
      const now = getUTCUnixTimestamp()
      const entryStats = (word as { entryStats?: { level: number; streak: number; correctCount: number; rusty: boolean } }).entryStats
      const base = normalizeWordStats(entryStats)
      const next = wordState.wrongCount === 0 ? applyCleanCompletion(base, now) : applyError(base, now)
      void db.wordListItems.update(entryId, {
        level: next.level,
        streak: next.streak,
        correctCount: next.correctCount,
        rusty: next.rusty,
        lastPracticedAt: now,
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

  const letters = wordState.displayWord.split('').map((t, index) => {
    return (
      <Letter
        key={`${index}-${t}`}
        letter={t}
        visible={getLetterVisible(index)}
        state={wordState.letterStates[index]}
        inheritFontSize={isInline}
      />
    )
  })

  if (isInline) {
    return (
      <>
        <InputHandler updateInput={handleUpdateInput} onImeText={showImeTipForAWhile} force={inlineInputMode} />
        <span
          className={`inline-flex flex-wrap items-baseline font-mono ${wordState.hasWrong ? style.wrong : ''}`}
          onMouseEnter={() => handleHoverWord(true)}
          onMouseLeave={() => handleHoverWord(false)}
          onMouseDown={dictLookup.onMouseDown}
          onClick={(e) => dictLookup.handleClick(word.name, e)}
          title="点击查词"
        >
          {letters}
          {pronunciationIsOpen && (
            <span
              className="ml-1 inline-flex items-baseline"
              onClick={(event) => event.stopPropagation()}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <WordPronunciationIcon
                word={word}
                lang={currentLanguage}
                ref={wordPronunciationIconRef}
                className="h-3.5 w-3.5"
                onEnd={handleWordAudioEnd}
              />
            </span>
          )}
        </span>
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

  return (
    <>
      <InputHandler updateInput={handleUpdateInput} onImeText={showImeTipForAWhile} force={inlineInputMode} />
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
            onMouseDown={dictLookup.onMouseDown}
            onClick={(e) => dictLookup.handleClick(word.name, e)}
            title="点击查词"
            className={`flex items-center ${isTextSelectable && 'select-all'} justify-center ${wordState.hasWrong ? style.wrong : ''}`}
          >
            {letters}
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
