import { TypingContext, TypingStateActionType } from '../../store'
import type { TypingState } from '../../store/type'
import PrevAndNextWord from '../PrevAndNextWord'
import Progress from '../Progress'
import CurrentSentenceButton from './components/CurrentSentenceButton'
import MarkdownUnit from './components/MarkdownUnit'
import MdPracticeSettings from './components/MdPracticeSettings'
import NextWordBox from './components/NextWordBox'
import Phonetic from './components/Phonetic'
import PreviousSentence from './components/PreviousSentence'
import Translation from './components/Translation'
import WordComponent from './components/Word'
import WordWall from './components/WordWall'
import { lookupGlobalTrans } from '@/core/translation/global-dictionary'
import { usePrefetchPronunciationSound } from '@/hooks/usePronunciation'
import {
  fontSizeConfigAtom,
  isReviewModeAtom,
  isShowPrevAndNextWordAtom,
  isWordListCenterOpenAtom,
  loopWordConfigAtom,
  mdVerifyNonceAtom,
  phoneticConfigAtom,
  reviewModeInfoAtom,
  twoPassChapterAtom,
  wordDictationConfigAtom,
} from '@/store'
import type { Word } from '@/typings'
import { parseUnitTranslation } from '@/utils/markdown/parser'
import { useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'

export default function WordPanel() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!
  const phoneticConfig = useAtomValue(phoneticConfigAtom)
  const fontSizeConfig = useAtomValue(fontSizeConfigAtom)
  const isShowPrevAndNextWord = useAtomValue(isShowPrevAndNextWordAtom)
  const isWordListCenterOpen = useAtomValue(isWordListCenterOpenAtom)
  const [wordComponentKey, setWordComponentKey] = useState(0)
  const mdUnitRef = useRef<HTMLDivElement>(null)
  const [mdUnitWidth, setMdUnitWidth] = useState(0)
  const [currentWordExerciseCount, setCurrentWordExerciseCount] = useState(0)
  const { times: loopWordTimes } = useAtomValue(loopWordConfigAtom)
  // Looping the same word keeps this index. Skip, previous, and a new chapter do not.
  useEffect(() => {
    setCurrentWordExerciseCount(0)
  }, [state.chapterData.index, state.chapterData.words])
  const currentWord = state.chapterData.words[state.chapterData.index]
  const nextWord = state.chapterData.words[state.chapterData.index + 1] as Word | undefined
  const prevWord = state.chapterData.words[state.chapterData.index - 1]
  const mdTranslation = useMemo(
    () => (currentWord?.markdown?.unitSource ? parseUnitTranslation(currentWord.markdown.unitSource) : null),
    [currentWord?.markdown?.unitSource],
  )
  const [globalTranslation, setGlobalTranslation] = useState<string[]>([])
  const currentWordName = currentWord?.name
  const currentWordTrans = currentWord?.trans
  useEffect(() => {
    let cancelled = false
    setGlobalTranslation([])
    if (!currentWordName || (currentWordTrans?.length ?? 0) > 0) return
    void lookupGlobalTrans(currentWordName).then((translation) => {
      if (!cancelled) setGlobalTranslation(translation)
    })
    return () => {
      cancelled = true
    }
  }, [currentWordName, currentWordTrans])
  const mdTranslationText = currentWord
    ? mdTranslation?.redirects[currentWord.name.toLowerCase()] || currentWord.trans[0] || globalTranslation[0] || ''
    : ''

  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const mdVerifyNonce = useAtomValue(mdVerifyNonceAtom)
  const twoPassChapter = useAtomValue(twoPassChapterAtom)
  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)

  usePrefetchPronunciationSound(currentWord?.markdown ? undefined : nextWord?.name)

  const reloadCurrentWordComponent = useCallback(() => {
    setWordComponentKey((old) => old + 1)
  }, [])

  const updateReviewRecord = useCallback(
    (state: TypingState) => {
      setReviewModeInfo((old) => ({
        ...old,
        reviewRecord: old.reviewRecord ? { ...old.reviewRecord, index: state.chapterData.index } : undefined,
      }))
    },
    [setReviewModeInfo],
  )

  useEffect(() => {
    if (!twoPassChapter || state.practicePass !== 'typing') return
    setWordDictationConfig((old) => (old.isOpen ? { ...old, isOpen: false } : old))
  }, [setWordDictationConfig, state.practicePass, twoPassChapter])

  const onFinish = useCallback(() => {
    if (state.chapterData.index < state.chapterData.words.length - 1 || currentWordExerciseCount < loopWordTimes - 1) {
      // 用户完成当前单词
      if (currentWordExerciseCount < loopWordTimes - 1) {
        setCurrentWordExerciseCount((old) => old + 1)
        dispatch({ type: TypingStateActionType.LOOP_CURRENT_WORD })
        reloadCurrentWordComponent()
      } else {
        setCurrentWordExerciseCount(0)
        if (isReviewMode) {
          dispatch({
            type: TypingStateActionType.NEXT_WORD,
            payload: {
              updateReviewRecord,
            },
          })
        } else {
          dispatch({ type: TypingStateActionType.NEXT_WORD })
        }
      }
    } else {
      // 双练模式：先完成打字，再在同一章节自动开始默写。
      if (twoPassChapter && state.practicePass === 'typing') {
        setWordDictationConfig((old) => ({ ...old, isOpen: true, openBy: 'user' }))
        // 第二遍只练原始章节词，不把第一遍的加练副本带进来。
        const chapterWords = state.chapterData.words.filter((candidate) => !candidate.retry)
        dispatch({
          type: TypingStateActionType.REPEAT_CHAPTER,
          shouldShuffle: false,
          pass: 'dictation',
          words: chapterWords,
        })
        return
      }
      // 用户完成当前章节
      dispatch({ type: TypingStateActionType.FINISH_CHAPTER })
      if (isReviewMode) {
        setReviewModeInfo((old) => ({ ...old, reviewRecord: old.reviewRecord ? { ...old.reviewRecord, isFinished: true } : undefined }))
      }
    }
  }, [
    state.chapterData.index,
    state.chapterData.words.length,
    currentWordExerciseCount,
    loopWordTimes,
    dispatch,
    reloadCurrentWordComponent,
    isReviewMode,
    updateReviewRecord,
    setReviewModeInfo,
    setWordDictationConfig,
    state.practicePass,
    twoPassChapter,
  ])

  const onSkipWord = useCallback(
    (type: 'prev' | 'next') => {
      dispatch({ type: TypingStateActionType.STEP_WORD, direction: type })
    },
    [dispatch],
  )

  useHotkeys(
    'Ctrl + Shift + ArrowLeft',
    (e) => {
      e.preventDefault()
      onSkipWord('prev')
    },
    { preventDefault: true, enabled: !isWordListCenterOpen },
    [isWordListCenterOpen],
  )

  useHotkeys(
    'Ctrl + Shift + ArrowRight',
    (e) => {
      e.preventDefault()
      onSkipWord('next')
    },
    { preventDefault: true, enabled: !isWordListCenterOpen },
    [isWordListCenterOpen],
  )
  const [isShowTranslation, setIsHoveringTranslation] = useState(false)

  const handleShowTranslation = useCallback((checked: boolean) => {
    setIsHoveringTranslation(checked)
  }, [])

  useHotkeys(
    'tab',
    () => {
      handleShowTranslation(true)
    },
    { enableOnFormTags: true, preventDefault: true, enabled: !isWordListCenterOpen },
    [isWordListCenterOpen],
  )

  useHotkeys(
    'tab',
    () => {
      handleShowTranslation(false)
    },
    { enableOnFormTags: true, keyup: true, preventDefault: true, enabled: !isWordListCenterOpen },
    [isWordListCenterOpen],
  )

  useEffect(() => {
    if (!currentWord?.markdown || !mdUnitRef.current) return
    const element = mdUnitRef.current.querySelector('.max-w-3xl') ?? mdUnitRef.current
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      if (width > 0) setMdUnitWidth(width)
    })
    observer.observe(element)
    setMdUnitWidth(element.getBoundingClientRect().width)
    return () => observer.disconnect()
  }, [currentWord?.markdown])

  const shouldShowTranslation = useMemo(() => {
    return isShowTranslation || state.isTransVisible
  }, [isShowTranslation, state.isTransVisible])

  if (currentWord?.markdown) {
    return (
      <div className="relative flex h-full w-full flex-col overflow-hidden">
        <div className="container absolute inset-x-0 top-0 z-10 flex h-24 justify-between px-12 pt-6">
          {isShowPrevAndNextWord && state.isTyping && (
            <>
              <PrevAndNextWord type="prev" />
              <MdPracticeSettings />
              <NextWordBox />
            </>
          )}
        </div>

        <div className="relative flex h-[50%] w-full shrink-0 flex-col items-center justify-end px-12 pb-[2%]">
          {!state.isTyping && (
            <div className="absolute inset-0 z-10 flex items-center justify-center backdrop-blur-sm">
              <p className="w-full select-none text-center text-xl text-gray-600 dark:text-gray-50">
                按任意键{state.timerData.time ? '继续' : '开始'}
              </p>
            </div>
          )}
          <WordWall
            words={state.chapterData.words}
            index={state.chapterData.index}
            width={mdUnitWidth ? (mdUnitWidth * 2) / 3 : undefined}
          />
          <PreviousSentence word={prevWord} />
          <div className="relative z-10">
            <WordComponent
              word={currentWord}
              onFinish={onFinish}
              fontScale={1.1}
              key={`${state.practicePass}-${state.chapterData.index}-${wordComponentKey + mdVerifyNonce}`}
            />
          </div>
          <div
            data-testid="md-translation-slot"
            className="relative z-10 flex min-h-[2.75rem] items-center justify-center"
            style={{ maxWidth: mdUnitWidth ? `${((mdUnitWidth * 2) / 3) * 0.6}px` : undefined }}
          >
            <span
              aria-hidden
              className="absolute inset-0 rounded-xl bg-white/30 dark:bg-gray-900/30"
              style={{
                maskImage: 'linear-gradient(90deg, transparent 0, black 24px, black calc(100% - 24px), transparent 100%)',
                WebkitMaskImage: 'linear-gradient(90deg, transparent 0, black 24px, black calc(100% - 24px), transparent 100%)',
              }}
            />
            <div className="relative z-10 flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-1 overflow-hidden px-3 py-1">
              {phoneticConfig.isOpen && <Phonetic word={currentWord} />}
              {state.isTransVisible !== false && mdTranslationText && (
                <span
                  className="max-w-full truncate text-center font-sans text-gray-600 dark:text-gray-400"
                  style={{ fontSize: `${fontSizeConfig.translateFont}px` }}
                >
                  {mdTranslationText}
                </span>
              )}
              <CurrentSentenceButton word={currentWord} />
            </div>
          </div>
        </div>

        <div className="flex min-h-0 w-full flex-1 flex-col items-center">
          <div ref={mdUnitRef} className="w-full">
            <MarkdownUnit word={currentWord} />
          </div>
          <Progress className={`mb-2 mt-2 shrink-0 ${state.isTyping ? 'opacity-100' : 'opacity-0'}`} />
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <div className="container flex h-24 w-full shrink-0 grow-0 justify-between px-12 pt-10">
        {isShowPrevAndNextWord && state.isTyping && (
          <>
            <PrevAndNextWord type="prev" />
            <NextWordBox />
          </>
        )}
      </div>
      <div className="container flex flex-grow flex-col items-center justify-center">
        {currentWord && (
          <div className="relative flex w-full justify-center">
            {!state.isTyping && (
              <div className="absolute flex h-full w-full justify-center">
                <div className="z-10 flex w-full items-center backdrop-blur-sm">
                  <p className="w-full select-none text-center text-xl text-gray-600 dark:text-gray-50">
                    按任意键{state.timerData.time ? '继续' : '开始'}
                  </p>
                </div>
              </div>
            )}
            <div className="relative">
              <WordComponent
                word={currentWord}
                onFinish={onFinish}
                key={`${state.practicePass}-${state.chapterData.index}-${wordComponentKey}`}
              />
              {phoneticConfig.isOpen && <Phonetic word={currentWord} />}
              <Translation
                trans={currentWord.trans.length > 0 ? currentWord.trans.join('；') : globalTranslation.join('；')}
                showTrans={shouldShowTranslation}
                onMouseEnter={() => handleShowTranslation(true)}
                onMouseLeave={() => handleShowTranslation(false)}
              />
            </div>
          </div>
        )}
      </div>
      <Progress className={`mb-10 mt-auto ${state.isTyping ? 'opacity-100' : 'opacity-0'}`} />
    </div>
  )
}
