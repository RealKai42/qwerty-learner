import type { WordUpdateAction } from '../InputHandler'
import InputHandler from '../InputHandler'
import InputErrorToast from './InputErrorToast'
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
import { entryStatsToDbPatch, resolveAutoEntryStats } from '@/core/practice/entry-stats'
import { rollbackInputToWordBoundary } from '@/core/practice/input-buffer'
import type { WordPracticeStats } from '@/core/practice/level'
import { shouldAppendRetryCopy } from '@/core/practice/retry'
import { isHandTransposition, isInputTypingError } from '@/core/practice/typing-error'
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
  mdActiveWordStateAtom,
  mdLeadMsAtom,
  mdMistakeNoticeAtom,
  mdMistakeTargetListAtom,
  mdReadModeAtom,
  mdRecentCorrectAtom,
  mdRecentMistakesAtom,
  mdVerifyAtom,
  mdVerifyNonceAtom,
  mdWaitSentenceAtom,
  minorInputErrorDetectionAtom,
  inputErrorDetectionAtom,
  leftRightTranspositionDetectionAtom,
  pronunciationIsOpenAtom,
  readingConfigAtom,
  typingRecentMistakesAtom,
  typingUndoNoticeAtom,
  typingVerifyAtom,
  wordDictationConfigAtom,
  dictationStatsSourceAtom,
  wrongWordsPracticeConfigAtom,
  retryPracticeSettingsAtom,
} from '@/store'
import type { MarkdownWordMeta, Word } from '@/typings'
import { CTRL, getUTCUnixTimestamp, getUtcStringForMixpanel, isImeText, straightenQuotes } from '@/utils'
import { db, useSaveWordRecord } from '@/utils/db'
import { captureMistakeContent, getOrCreateWordListByName, removeWordFromWordList } from '@/utils/db/word-list'
import { isDictationLetterVisible } from '@/utils/dictation'
import { buildSinglePracticeWordSource, buildTargetSentenceSpeech, resolveMdReadMode } from '@/utils/markdown/parser'
import { dedupeRecent } from '@/utils/recent'
import { computeSentenceStartDelay } from '@/utils/speech'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useImmer } from 'use-immer'

type PendingTransposition = {
  actualChar: string
  expectedChar: string
  expectedNext: string
  firstCode?: string
  timestamp: number
  letterMistake: WordState['letterMistake']
}
/** 统一朗读模式：单元自身 readMode 优先，全局 auto 时回退解析器默认值。 */
function resolveSpeechMode(markdown: MarkdownWordMeta, setting: 'auto' | 'all' | 'first' | 'current') {
  return resolveMdReadMode(markdown.unitSource, setting, markdown.readMode)
}

export default function WordComponent({
  word,
  onFinish,
  variant = 'default',
  fontScale = 1,
}: {
  word: Word
  onFinish: () => void
  /** inline 用于 Markdown 单元内的嵌入式练习 */
  variant?: 'default' | 'inline'
  /** 在设置字号基础上的缩放，默认 1 */
  fontScale?: number
}) {
  const isInline = variant === 'inline'
  const inlineInputMode = isInline ? (isImeText(word.name) ? 'textarea' : 'keyboard') : undefined
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const [wordState, setWordState] = useImmer<WordState>(structuredClone(initialWordState))

  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const dictationStatsSource = useAtomValue(dictationStatsSourceAtom)
  const writeDictationStats = wordDictationConfig.isOpen && dictationStatsSource === 'dictation'

  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const mdMistakeTargetListId = useAtomValue(mdMistakeTargetListAtom)
  const mdVerify = useAtomValue(mdVerifyAtom)
  const typingVerify = useAtomValue(typingVerifyAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const setMdRecentMistakes = useSetAtom(mdRecentMistakesAtom)
  const setMdRecentCorrect = useSetAtom(mdRecentCorrectAtom)
  const setMdActiveWordState = useSetAtom(mdActiveWordStateAtom)
  const setMdVerify = useSetAtom(mdVerifyAtom)
  const setMdVerifyNonce = useSetAtom(mdVerifyNonceAtom)
  const setMdMistakeNotice = useSetAtom(mdMistakeNoticeAtom)
  const setTypingRecentMistakes = useSetAtom(typingRecentMistakesAtom)
  const setTypingVerify = useSetAtom(typingVerifyAtom)
  const setTypingUndoNotice = useSetAtom(typingUndoNoticeAtom)
  const wrongWordsPracticeConfig = useAtomValue(wrongWordsPracticeConfigAtom)
  const retryPracticeSettings = useAtomValue(retryPracticeSettingsAtom)
  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)
  const dictLookup = useDictLookup()
  const { speakChunks, cancel: cancelSpeech, isSupported: isSpeechSupported } = useChunkedSpeech()
  const isTextSelectable = useAtomValue(isTextSelectableAtom)
  const isIgnoreCaseConfig = useAtomValue(isIgnoreCaseAtom)
  const isTipaWord = (word as { markdown?: MarkdownWordMeta }).markdown?.isTipa === true
  // TIPA 的 N/n、S/s 是不同音标，不能忽略大小写
  const isIgnoreCase = isIgnoreCaseConfig && !isTipaWord
  const isShowAnswerOnHover = useAtomValue(isShowAnswerOnHoverAtom)
  const saveWordRecord = useSaveWordRecord()
  // const wordLogUploader = useMixPanelWordLogUploader(state)
  const [playKeySound, playBeepSound, playHintSound] = useKeySounds()
  const pronunciationIsOpen = useAtomValue(pronunciationIsOpenAtom)
  const [isHoveringWord, setIsHoveringWord] = useState(false)
  const hoverRevealTimerRef = useRef<number>()
  const lastKeyCodeRef = useRef<string>()
  const lastKeyTimestampRef = useRef(0)
  const [pendingTransposition, setPendingTransposition] = useState<PendingTransposition | null>(null)
  const pendingTranspositionRef = useRef<PendingTransposition | null>(null)
  const hasWrongRef = useRef(false)
  const [wrongReveal, setWrongReveal] = useState(false)
  const wrongRevealTimerRef = useRef<number>()
  const [inputErrorNotice, setInputErrorNotice] = useState(false)
  const inputErrorTimerRef = useRef<number>()

  useEffect(() => {
    return () => {
      if (inputErrorTimerRef.current) window.clearTimeout(inputErrorTimerRef.current)
    }
  }, [])
  const currentLanguage = useAtomValue(currentDictInfoAtom).language
  const currentLanguageCategory = useAtomValue(currentDictInfoAtom).languageCategory
  const readingConfig = useAtomValue(readingConfigAtom)

  const isRetryWord = (word as { retry?: boolean }).retry === true

  useEffect(() => {
    if (!retryPracticeSettings.leaveDictationOnRetry || !isRetryWord) return
    setWordDictationConfig((old) => (old.isOpen ? { ...old, isOpen: false } : old))
  }, [isRetryWord, retryPracticeSettings.leaveDictationOnRetry, setWordDictationConfig])

  const mdLeadMs = useAtomValue(mdLeadMsAtom)
  const mdWaitSentence = useAtomValue(mdWaitSentenceAtom)
  const mdReadMode = useAtomValue(mdReadModeAtom)
  const inputErrorDetection = useAtomValue(inputErrorDetectionAtom)
  const minorInputErrorDetection = useAtomValue(minorInputErrorDetectionAtom)
  const leftRightTranspositionDetection = useAtomValue(leftRightTranspositionDetectionAtom)

  const sentenceFallbackRef = useRef<number>()
  const wordAudioStartedRef = useRef(false)
  const sentencePlayedRef = useRef(false)
  const sentenceDoneRef = useRef(false)
  const pendingFinishRef = useRef(false)
  const finishCalledRef = useRef(false)
  const [waitingForSpeech, setWaitingForSpeech] = useState(false)

  const clearSentenceFallback = useCallback(() => {
    window.clearTimeout(sentenceFallbackRef.current)
  }, [])

  const finishWord = useCallback(() => {
    if (finishCalledRef.current) return
    finishCalledRef.current = true
    pendingFinishRef.current = false
    setWaitingForSpeech(false)
    onFinish()
  }, [onFinish])

  const skipSpeech = useCallback(() => {
    clearSentenceFallback()
    sentencePlayedRef.current = true
    sentenceDoneRef.current = true
    cancelSpeech()
    finishWord()
  }, [cancelSpeech, clearSentenceFallback, finishWord])

  // MD 朗读：单词结束后读目标词所在句（不读最后一行 // 翻译）
  const speakTargetSentence = useCallback(
    (onEnd?: () => void) => {
      // TIPA token 不是英语单词，不交给语音合成
      if (isTipaWord) {
        onEnd?.()
        return
      }
      const markdown = (word as { markdown?: MarkdownWordMeta }).markdown
      if (!markdown) {
        onEnd?.()
        return
      }
      const sentence = buildTargetSentenceSpeech(markdown.unitSource, markdown.boldIndex, resolveSpeechMode(markdown, mdReadMode))
      if (!sentence) {
        onEnd?.()
        return
      }
      speakChunks([sentence], {
        voiceURI: readingConfig.voiceURI,
        rate: readingConfig.rate,
        volume: readingConfig.volume,
        lang: 'en-US',
        onEnd,
      })
    },
    [isTipaWord, mdReadMode, readingConfig.rate, readingConfig.voiceURI, readingConfig.volume, speakChunks, word],
  )

  const speakSentenceOnce = useCallback(() => {
    if (sentencePlayedRef.current) return
    sentencePlayedRef.current = true
    speakTargetSentence(() => {
      sentenceDoneRef.current = true
      if (pendingFinishRef.current) finishWord()
    })
  }, [finishWord, speakTargetSentence])

  const handleWordAudioStart = useCallback(
    (durationMs?: number) => {
      wordAudioStartedRef.current = true
      clearSentenceFallback()
      const delay = computeSentenceStartDelay(durationMs, mdLeadMs)
      if (delay === null) return
      sentenceFallbackRef.current = window.setTimeout(() => speakSentenceOnce(), delay)
    },
    [clearSentenceFallback, mdLeadMs, speakSentenceOnce],
  )

  const handleWordAudioEnd = useCallback(() => {
    clearSentenceFallback()
    speakSentenceOnce()
  }, [clearSentenceFallback, speakSentenceOnce])

  const handleWordAudioError = useCallback(() => {
    clearSentenceFallback()
    speakSentenceOnce()
  }, [clearSentenceFallback, speakSentenceOnce])

  const speakSentenceOnceRef = useRef(speakSentenceOnce)
  speakSentenceOnceRef.current = speakSentenceOnce

  // 单词音频连“开始”都没发生（自动播放被拦截/加载失败）时，3 秒后仍然读句子
  useEffect(() => {
    wordAudioStartedRef.current = false
    if (!isMarkdownPractice || !pronunciationIsOpen || !state.isTyping) return

    const timer = window.setTimeout(() => {
      if (!wordAudioStartedRef.current) speakSentenceOnceRef.current()
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [isMarkdownPractice, pronunciationIsOpen, state.isTyping, word])

  // 切换单词/卸载：取消上一句的朗读
  useEffect(() => {
    return () => {
      clearSentenceFallback()
      cancelSpeech()
    }
  }, [cancelSpeech, clearSentenceFallback])

  // 暂停或关闭发音：取消句子朗读（单词音频由图标自身的 autoPlay 停止）
  useEffect(() => {
    if (state.isTyping && pronunciationIsOpen) return
    clearSentenceFallback()
    cancelSpeech()
  }, [cancelSpeech, clearSentenceFallback, pronunciationIsOpen, state.isTyping])

  // 兜底：等待超过 10s 仍未结束则自动推进
  useEffect(() => {
    if (!waitingForSpeech) return
    const timer = window.setTimeout(() => skipSpeech(), 10000)
    return () => window.clearTimeout(timer)
  }, [skipSpeech, waitingForSpeech])

  // 等待期间按空格：跳过所有等待（朗读/兜底）并直接进入下一个词
  useEffect(() => {
    if (!waitingForSpeech) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.repeat) return
      if (event.code !== 'Space' && event.key !== ' ') return
      // 只有当前词确实完成后，空格才是“跳过朗读”；否则空格仍属于词组输入。
      if (!wordState.isFinished) return
      event.preventDefault()
      event.stopImmediatePropagation()
      skipSpeech()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [skipSpeech, waitingForSpeech, wordState.isFinished])

  // 切到查词标签页时 Web Speech 会暂停且不回调 onEnd；
  // 在页面隐藏时立即结束等待，避免返回后输入正确却卡在保护状态。
  useEffect(() => {
    if (!waitingForSpeech) return
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') skipSpeech()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [skipSpeech, waitingForSpeech])
  const currentChapter = useAtomValue(currentChapterAtom)
  const isWordListCenterOpen = useAtomValue(isWordListCenterOpenAtom)

  // 把当前大词的输入状态同步给 MD 卡片里的当前 token（只读镜像，用于默写遮罩）
  useEffect(() => {
    if (!isMarkdownPractice) return

    setMdActiveWordState({
      word: word.name,
      displayWord: wordState.displayWord,
      letterStates: wordState.letterStates.slice(),
      randomLetterVisible: wordState.randomLetterVisible.slice(),
      wrongCount: wordState.wrongCount,
    })

    return () => setMdActiveWordState(null)
  }, [
    isMarkdownPractice,
    setMdActiveWordState,
    word.name,
    wordState.displayWord,
    wordState.letterStates,
    wordState.randomLetterVisible,
    wordState.wrongCount,
  ])

  // 首次打错就记入错题列表（不等整词完成）
  const mdCapturedRef = useRef(false)
  const captureMdMistake = useCallback(() => {
    const markdown = (word as { markdown?: MarkdownWordMeta }).markdown
    if (!isMarkdownPractice || !markdown) return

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
        setMdRecentMistakes((old) =>
          dedupeRecent([{ word: wordName, listId, index: wordIndex, time: Date.now() }, ...old], (item) => item.word),
        )
      } catch (error) {
        console.error(error)
      }
    })()
  }, [
    isMarkdownPractice,
    markdownPractice?.listId,
    markdownPractice?.name,
    mdMistakeTargetListId,
    setMdRecentMistakes,
    state.chapterData.index,
    word,
  ])

  useEffect(() => {
    if (!isMarkdownPractice) return
    // 验证期间不再往列表/最近队列追加
    if (mdVerify) return
    if (wordState.wrongCount === 0) {
      mdCapturedRef.current = false
      return
    }
    if (mdCapturedRef.current) return
    mdCapturedRef.current = true
    captureMdMistake()
  }, [captureMdMistake, isMarkdownPractice, mdVerify, wordState.wrongCount])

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

    hasWrongRef.current = false
    setWrongReveal(false)
    setPendingTransposition(null)
    window.clearTimeout(wrongRevealTimerRef.current)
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
          lastKeyCodeRef.current = 'code' in updateAction.event ? updateAction.event.code : undefined
          lastKeyTimestampRef.current = updateAction.event.timeStamp
          // The key that restarted the chapter is not the first letter.
          if (updateAction.value === ' ' && isRepeatSpacePending()) {
            updateAction.event.preventDefault()
            return
          }

          if (wordState.hasWrong || hasWrongRef.current || pendingTranspositionRef.current) return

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

  const commitTypingError = useCallback(
    (isInput: boolean, letterMistake: WordState['letterMistake']) => {
      setWordState((state) => {
        if (isInput) {
          state.inputErrorCount += 1
        } else {
          state.wrongCount += 1
          state.letterMistake = letterMistake
        }
      })
      if (isInput) {
        setInputErrorNotice(true)
        if (inputErrorTimerRef.current) window.clearTimeout(inputErrorTimerRef.current)
        inputErrorTimerRef.current = window.setTimeout(() => setInputErrorNotice(false), 1800)
        dispatch({ type: TypingStateActionType.REPORT_INPUT_ERROR })
      } else {
        dispatch({
          type: TypingStateActionType.REPORT_WRONG_WORD,
          payload: {
            letterMistake,
            appendWrongWords: shouldAppendRetryCopy({
              isOpen: wrongWordsPracticeConfig.isOpen,
              isRetryWord,
              blockRetryFromRetry: retryPracticeSettings.blockRetryFromRetry,
            }),
          },
        })
        if (currentChapter === 0 && state.chapterData.index === 0 && wordState.wrongCount >= 3) {
          setShowTipAlert(true)
        }
      }
    },
    [
      currentChapter,
      dispatch,
      isRetryWord,
      retryPracticeSettings.blockRetryFromRetry,
      state.chapterData.index,
      wordState.wrongCount,
      wrongWordsPracticeConfig.isOpen,
    ],
  )
  const handleHoverWord = useCallback((checked: boolean) => {
    window.clearTimeout(hoverRevealTimerRef.current)
    if (!checked) {
      setIsHoveringWord(false)
      return
    }
    setIsHoveringWord(true)
    // 默写提示只短暂显示，避免一直照亮当前词
    hoverRevealTimerRef.current = window.setTimeout(() => setIsHoveringWord(false), 1200)
  }, [])
  useEffect(() => () => window.clearTimeout(hoverRevealTimerRef.current), [])
  useEffect(() => () => window.clearTimeout(wrongRevealTimerRef.current), [])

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
    (index: number) =>
      isDictationLetterVisible(
        index,
        wordState.letterStates,
        wordState.displayWord,
        wordState.randomLetterVisible,
        wordDictationConfig,
        (isShowAnswerOnHover && isHoveringWord) || wrongReveal,
      ),
    [
      isHoveringWord,
      isShowAnswerOnHover,
      wrongReveal,
      wordDictationConfig,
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

    const rawInputChar = wordState.inputWord[inputLength - 1]
    const rawCorrectChar = wordState.displayWord[inputLength - 1]
    // 输入框用 ␣ 表示显式空格；分类规则使用真实字符。
    const inputChar = rawInputChar === EXPLICIT_SPACE ? ' ' : rawInputChar
    const correctChar = rawCorrectChar === EXPLICIT_SPACE ? ' ' : rawCorrectChar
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
      const inputError = isInputTypingError(
        inputChar,
        correctChar,
        inputLength,
        lastKeyCodeRef.current,
        minorInputErrorDetection,
        inputErrorDetection,
      )
      if (wordDictationConfig.isOpen) {
        // 默写答错时短暂显示正确拼写，只影响当前词
        setWrongReveal(true)
        window.clearTimeout(wrongRevealTimerRef.current)
        wrongRevealTimerRef.current = window.setTimeout(() => setWrongReveal(false), 1600)
      }
      // 先把新的错字表算出来，dispatch 必须放在 updater 外面：
      // React 严格模式会重复调用 updater，副作用写在里面会导致错误次数翻倍。
      const nextLetterMistake = inputError
        ? wordState.letterMistake
        : {
            ...wordState.letterMistake,
            [inputLength - 1]: [...(wordState.letterMistake[inputLength - 1] ?? []), rawInputChar],
          }

      hasWrongRef.current = true
      setWordState((state) => {
        state.letterStates[inputLength - 1] = 'wrong'
        state.hasWrong = true
        state.hasMadeInputWrong = true
        state.letterTimeArray = []
      })

      const nextRawChar = wordState.displayWord[inputLength]
      const nextChar = nextRawChar === EXPLICIT_SPACE ? ' ' : nextRawChar
      const canTranspose =
        !inputError &&
        inputErrorDetection &&
        leftRightTranspositionDetection &&
        Boolean(nextChar) &&
        inputChar.toLowerCase() === nextChar.toLowerCase()

      if (canTranspose) {
        const pending = {
          actualChar: inputChar,
          expectedChar: correctChar,
          expectedNext: nextChar,
          firstCode: lastKeyCodeRef.current,
          timestamp: lastKeyTimestampRef.current,
          letterMistake: nextLetterMistake,
        }
        pendingTranspositionRef.current = pending
        setPendingTransposition(pending)
      } else {
        commitTypingError(inputError, nextLetterMistake)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordState.inputWord])

  useEffect(() => {
    if (wordState.hasWrong) {
      const timer = setTimeout(() => {
        setWordState((state) => {
          // 只回滚到当前空格边界，保留前面已完成的单词缓冲区。
          const rollback = rollbackInputToWordBoundary(state.inputWord.slice(0, -1))
          state.inputWord = rollback.input
          state.letterStates = state.letterStates.map((value, index) => (index < rollback.start ? value : 'normal'))
          state.hasWrong = false
          hasWrongRef.current = false
        })
      }, 300)

      return () => {
        clearTimeout(timer)
      }
    }
  }, [wordState.hasWrong, setWordState])

  // 常驻监听：错误发生后即使 React 还没重新渲染，第二个键也能被捕获。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const pending = pendingTranspositionRef.current
      if (!pending) return
      if (event.repeat || event.isComposing) return
      if (event.timeStamp - pending.timestamp > 50) return
      const key = event.key === EXPLICIT_SPACE ? ' ' : event.key
      if (key.toLowerCase() !== pending.expectedChar.toLowerCase()) return
      if (!isHandTransposition(pending.actualChar, pending.expectedChar, pending.expectedNext, pending.firstCode, event.code)) {
        return
      }
      event.preventDefault()
      pendingTranspositionRef.current = null
      setPendingTransposition(null)
      commitTypingError(true, pending.letterMistake)
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [commitTypingError])

  useEffect(() => {
    if (!pendingTransposition) return
    // 定时器略晚于 50ms；真正的边界用 event.timeStamp 判断。
    const timer = window.setTimeout(() => {
      if (pendingTranspositionRef.current !== pendingTransposition) return
      pendingTranspositionRef.current = null
      setPendingTransposition(null)
      commitTypingError(false, pendingTransposition.letterMistake)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [commitTypingError, pendingTransposition])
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
        const isCurrentWord = verify.previousIndex === verify.index
        setMdVerify(null)
        dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: false })
        if (isCurrentWord) {
          if (clean) {
            // 当前词撤销成功：当前词已完成，正常推进到下一词
            finishWord()
          } else {
            // 当前词撤销失败：重置当前词，保留条目，用户可继续或再次撤销
            setMdVerifyNonce((old) => old + 1)
          }
        } else {
          dispatch({ type: TypingStateActionType.GO_TO_WORD, payload: { index: verify.previousIndex } })
        }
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
          // 撤销原词时同步移除它的加练副本，避免用户再练一遍已经撤销的词。
          dispatch({ type: TypingStateActionType.REMOVE_RETRY_COPY, payload: { sourceIndex: verify.index } })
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

    // 词单/MD：按本次是否零错误更新条目对应模式的活跃等级
    const entryId = (word as { entryId?: number }).entryId
    if ((listPractice || isMarkdownPractice) && entryId !== undefined) {
      const now = getUTCUnixTimestamp()
      const entryStats = (word as { entryStats?: WordPracticeStats }).entryStats
      const auto = resolveAutoEntryStats(entryStats, wordState.wrongCount, now)
      if (auto.shouldWrite) {
        void db.wordListItems.update(entryId, entryStatsToDbPatch(auto.stats, writeDictationStats ? 'dictation' : 'typing', now))
      }
    }

    // 零错误完成的 MD 词进入「最近正确」，供手动加入列表
    if (isMarkdownPractice) {
      const markdown = (word as { markdown?: MarkdownWordMeta }).markdown
      if (wordState.wrongCount === 0 && markdown) {
        setMdRecentCorrect((old) =>
          dedupeRecent(
            [
              {
                word: word.name,
                index: state.chapterData.index,
                unitSource: markdown.unitSource,
                boldIndex: markdown.boldIndex,
                time: Date.now(),
              },
              ...old,
            ],
            (item) => item.word,
          ),
        )
      }
    }

    dispatch({ type: TypingStateActionType.SET_IS_SAVING_RECORD, payload: false })

    // 等整句读完再继续；验证分支已提前 return，不等待
    if (isMarkdownPractice && mdWaitSentence && pronunciationIsOpen && isSpeechSupported) {
      const markdown = (word as { markdown?: MarkdownWordMeta }).markdown
      const sentence = markdown
        ? buildTargetSentenceSpeech(markdown.unitSource, markdown.boldIndex, resolveSpeechMode(markdown, mdReadMode))
        : null
      if (sentence) {
        if (sentenceDoneRef.current) {
          finishWord()
        } else {
          pendingFinishRef.current = true
          setWaitingForSpeech(true)
          speakSentenceOnce()
        }
        return
      }
    }

    finishWord()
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
        fontScale={fontScale}
      />
    )
  })

  if (isInline) {
    return (
      <>
        <InputHandler updateInput={handleUpdateInput} onImeText={showImeTipForAWhile} force={inlineInputMode} />
        <InputErrorToast visible={inputErrorNotice} />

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
                autoPlay={isMarkdownPractice && pronunciationIsOpen && state.isTyping}
                onStart={handleWordAudioStart}
                onEnd={handleWordAudioEnd}
                onError={handleWordAudioError}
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
      <InputErrorToast visible={inputErrorNotice} />
      <div
        lang={currentLanguageCategory !== 'code' ? currentLanguageCategory : 'en'}
        className="flex flex-col items-center justify-center pb-0 pt-1"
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
                  onStart={handleWordAudioStart}
                  onEnd={handleWordAudioEnd}
                  onError={handleWordAudioError}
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
