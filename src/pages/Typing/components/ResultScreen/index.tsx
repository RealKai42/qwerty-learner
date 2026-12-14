import { beginIgnoringRepeatSpace } from '../../repeatSpace'
import { TypingContext, TypingStateActionType } from '../../store'
import ShareButton from '../ShareButton'
import { AuthorButton } from './AuthorButton'
import ConclusionBar from './ConclusionBar'
import RemarkRing from './RemarkRing'
import WordChip from './WordChip'
import styles from './index.module.css'
import Tooltip from '@/components/Tooltip'
import {
  currentChapterAtom,
  currentDictInfoAtom,
  infoPanelStateAtom,
  isMarkdownPracticeAtom,
  isReviewModeAtom,
  markdownChapterCountAtom,
  markdownPracticeAtom,
  listChapterCountAtom,
  listPracticeAtom,
  randomConfigAtom,
  mdMistakeTargetListAtom,
  nextChapterRetryWordsAtom,
  reviewModeInfoAtom,
  wordDictationConfigAtom,
} from '@/store'
import type { InfoPanelType } from '@/typings'
import type { WordWithIndex } from '@/typings'
import { recordOpenInfoPanelAction } from '@/utils'
import { addWordNameToWordList, getOrCreateWordListByName } from '@/utils/db/word-list'
import { Transition } from '@headlessui/react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useMemo } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useNavigate } from 'react-router-dom'
import IexportWords from '~icons/icon-park-outline/excel'
import IconCoffee from '~icons/mdi/coffee'
import IconXiaoHongShu from '~icons/my-icons/xiaohongshu'
import IconGithub from '~icons/simple-icons/github'
import IconWechat from '~icons/simple-icons/wechat'
import IconX from '~icons/tabler/x'

const ResultScreen = () => {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!

  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const setInfoPanelState = useSetAtom(infoPanelStateAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const targetListId = useAtomValue(mdMistakeTargetListAtom)
  const setNextChapterRetryWords = useSetAtom(nextChapterRetryWordsAtom)
  const navigate = useNavigate()

  const setReviewModeInfo = useSetAtom(reviewModeInfoAtom)
  const setListPractice = useSetAtom(listPracticeAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const setMarkdownPractice = useSetAtom(markdownPracticeAtom)
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const markdownChapterCount = useAtomValue(markdownChapterCountAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const listChapterCount = useAtomValue(listChapterCountAtom)
  const isMarkdownLastChapter = currentChapter >= markdownChapterCount - 1
  const isListLastChapter = currentChapter >= Math.max(1, listChapterCount) - 1

  useEffect(() => {
    // tick a zero timer to calc the stats
    dispatch({ type: TypingStateActionType.TICK_TIMER, addTime: 0 })
  }, [dispatch])

  const exportWords = useCallback(() => {
    const { words, userInputLogs } = state.chapterData
    const exportData = userInputLogs
      .filter((log) => !words[log.index]?.retry)
      .map((log) => {
        const word = words[log.index]
        const wordName = word.name
        return {
          ...word,
          trans: word.trans.join(';'),
          correctCount: log.correctCount,
          wrongCount: log.wrongCount,
          wrongLetters: Object.entries(log.LetterMistakes)
            .map(([key, mistakes]) => `${wordName[Number(key)]}:${mistakes.length}`)
            .join(';'),
        }
      })

    import('xlsx')
      .then(({ utils, writeFileXLSX }) => {
        const ws = utils.json_to_sheet(exportData)
        const wb = utils.book_new()
        utils.book_append_sheet(wb, ws, 'Data')
        writeFileXLSX(wb, `${currentDictInfo.name}第${currentChapter + 1}章.xlsx`)
      })
      .catch(() => {
        console.log('写入 xlsx 模块导入失败')
      })
  }, [currentChapter, currentDictInfo.name, state.chapterData])

  const memoryWrongWords = useMemo(() => {
    return state.chapterData.userInputLogs
      .filter((log) => log.wrongCount > 0)
      .map((log) => state.chapterData.words[log.index])
      .filter((word) => word !== undefined && !word.retry)
  }, [state.chapterData.userInputLogs, state.chapterData.words])

  const inputErrorWords = useMemo(() => {
    return state.chapterData.userInputLogs
      .filter((log) => log.inputErrorCount > 0)
      .map((log) => state.chapterData.words[log.index])
      .filter((word) => word !== undefined && !word.retry)
  }, [state.chapterData.userInputLogs, state.chapterData.words])

  const wrongWords = useMemo(() => {
    const byIndex = new Map<number, WordWithIndex>()
    for (const log of state.chapterData.userInputLogs) {
      if (log.wrongCount === 0 && log.inputErrorCount === 0) continue
      const word = state.chapterData.words[log.index]
      if (word && !word.retry) byIndex.set(log.index, word)
    }
    return Array.from(byIndex.values())
  }, [state.chapterData.userInputLogs, state.chapterData.words])

  const isLastChapter = useMemo(() => {
    if (listPractice) return isListLastChapter
    return currentChapter >= currentDictInfo.chapterCount - 1
  }, [currentChapter, currentDictInfo, isListLastChapter, listPractice])

  const correctRate = useMemo(() => {
    const chapterLength = state.chapterData.words.filter((word) => !word.retry).length
    const correctCount = chapterLength - wrongWords.length
    return chapterLength === 0 ? 0 : Math.floor((correctCount / chapterLength) * 100)
  }, [state.chapterData.words, wrongWords.length])

  const mistakeLevel = useMemo(() => {
    if (correctRate >= 85) {
      return 0
    } else if (correctRate >= 70) {
      return 1
    } else {
      return 2
    }
  }, [correctRate])

  const timeString = useMemo(() => {
    const seconds = state.timerData.time
    const minutes = Math.floor(seconds / 60)
    const minuteString = minutes < 10 ? '0' + minutes : minutes + ''
    const restSeconds = seconds % 60
    const secondString = restSeconds < 10 ? '0' + restSeconds : restSeconds + ''
    return `${minuteString}:${secondString}`
  }, [state.timerData.time])

  const repeatButtonHandler = useCallback(async () => {
    if (isReviewMode || isMarkdownPractice) {
      return
    }

    setWordDictationConfig((old) => {
      if (old.isOpen) {
        if (old.openBy === 'auto') {
          return { ...old, isOpen: false }
        }
      }
      return old
    })
    dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: randomConfig.isOpen })
  }, [isReviewMode, isMarkdownPractice, setWordDictationConfig, dispatch, randomConfig.isOpen])

  const dictationButtonHandler = useCallback(async () => {
    if (isReviewMode || isMarkdownPractice) {
      return
    }

    setWordDictationConfig((old) => ({ ...old, isOpen: true, openBy: 'auto' }))
    dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: randomConfig.isOpen, pass: 'dictation' })
  }, [isReviewMode, isMarkdownPractice, setWordDictationConfig, dispatch, randomConfig.isOpen])

  const nextButtonHandler = useCallback(() => {
    if (isMarkdownPractice) return
    if (isReviewMode && !listPractice) return
    if (listPractice && isLastChapter) return

    setWordDictationConfig((old) => {
      if (old.isOpen) {
        if (old.openBy === 'auto') {
          return { ...old, isOpen: false }
        }
      }
      return old
    })
    if (!isLastChapter) {
      setCurrentChapter((old) => old + 1)
      dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
    }
  }, [dispatch, isLastChapter, isMarkdownPractice, isReviewMode, listPractice, setCurrentChapter, setWordDictationConfig])

  const mdNextButtonHandler = useCallback(() => {
    if (!isMarkdownPractice || isMarkdownLastChapter) return
    setCurrentChapter((old) => old + 1)
    dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
  }, [dispatch, isMarkdownLastChapter, isMarkdownPractice, setCurrentChapter])

  const appendErrorsAndNext = useCallback(
    async (words: WordWithIndex[]) => {
      if (isReviewMode || (isMarkdownPractice ? isMarkdownLastChapter : isLastChapter)) return
      const selectedWords = words.filter((word, index, list) => list.findIndex((item) => item.index === word.index) === index)
      try {
        if (selectedWords.length > 0) {
          const listId = targetListId > 0 ? targetListId : await getOrCreateWordListByName('错题本')
          for (const word of selectedWords) {
            await addWordNameToWordList(listId, word.name, word.trans)
          }
          setNextChapterRetryWords(selectedWords)
        }
      } catch (error) {
        console.error('追加错题失败', error)
      } finally {
        if (isMarkdownPractice) mdNextButtonHandler()
        else nextButtonHandler()
      }
    },
    [
      isLastChapter,
      isMarkdownLastChapter,
      isMarkdownPractice,
      isReviewMode,
      mdNextButtonHandler,
      nextButtonHandler,
      setNextChapterRetryWords,
      targetListId,
    ],
  )
  const exitButtonHandler = useCallback(() => {
    if (isMarkdownPractice) {
      setMarkdownPractice(null)
      setCurrentChapter(0)
      navigate('/markdown')
      return
    }

    if (isReviewMode) {
      setCurrentChapter(0)
      setReviewModeInfo((old) => ({ ...old, isReviewMode: false }))
      setListPractice(null)
    } else {
      dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: false })
    }
  }, [dispatch, isMarkdownPractice, isReviewMode, navigate, setCurrentChapter, setListPractice, setMarkdownPractice, setReviewModeInfo])

  const repeatMarkdownHandler = useCallback(() => {
    dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: false })
  }, [dispatch])

  const onNavigateToGallery = useCallback(() => {
    setCurrentChapter(0)
    setReviewModeInfo((old) => ({ ...old, isReviewMode: false }))
    setListPractice(null)
    navigate('/gallery')
  }, [navigate, setCurrentChapter, setListPractice, setReviewModeInfo])

  const nextHotkeyHandler = useCallback(() => {
    if (isMarkdownPractice) {
      mdNextButtonHandler()
    } else {
      nextButtonHandler()
    }
  }, [isMarkdownPractice, mdNextButtonHandler, nextButtonHandler])

  useHotkeys(
    'enter',
    () => {
      nextHotkeyHandler()
    },
    { preventDefault: true },
  )

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key !== ' ' && event.code !== 'Space') return

      // Capture runs before Firefox chooses a new focus target for this key.
      event.preventDefault()
      event.stopImmediatePropagation()
      beginIgnoringRepeatSpace()
      void repeatButtonHandler()
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [repeatButtonHandler])

  useHotkeys(
    'shift+enter',
    () => {
      dictationButtonHandler()
    },
    { preventDefault: true },
  )
  useHotkeys(
    '1',
    () => {
      void appendErrorsAndNext(inputErrorWords)
    },
    { preventDefault: true, enabled: !isReviewMode && (isMarkdownPractice ? !isMarkdownLastChapter : !isLastChapter) },
  )

  useHotkeys(
    '2',
    () => {
      void appendErrorsAndNext(wrongWords)
    },
    { preventDefault: true, enabled: !isReviewMode && (isMarkdownPractice ? !isMarkdownLastChapter : !isLastChapter) },
  )

  const handleOpenInfoPanel = useCallback(
    (modalType: InfoPanelType) => {
      recordOpenInfoPanelAction(modalType, 'resultScreen')
      setInfoPanelState((state) => ({ ...state, [modalType]: true }))
    },
    [setInfoPanelState],
  )

  return (
    <div className="fixed inset-0 z-30 overflow-y-auto">
      <div className="absolute inset-0 bg-gray-300 opacity-80 dark:bg-gray-600"></div>
      <Transition
        show={true}
        enter="ease-in duration-300"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave="ease-out duration-100"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
      >
        <div className="flex h-screen items-center justify-center">
          <div className="my-card fixed flex w-[90vw] max-w-6xl flex-col overflow-hidden rounded-3xl bg-white pb-14 pl-10 pr-5 pt-10 shadow-lg dark:bg-gray-800 md:w-4/5 lg:w-3/5">
            <div className="text-center font-sans text-xl font-normal text-gray-900 dark:text-gray-400 md:text-2xl">
              {isMarkdownPractice && markdownPractice
                ? `${markdownPractice.name} 第 ${currentChapter + 1} 章`
                : `${currentDictInfo.name} ${isReviewMode ? '错题复习' : '第' + (currentChapter + 1) + '章'}`}
            </div>
            <button className="absolute right-7 top-5" onClick={exitButtonHandler}>
              <IconX className="text-gray-400" />
            </button>
            <div className="mt-10 flex flex-row gap-2 overflow-hidden">
              <div className="flex flex-shrink-0 flex-grow-0 flex-col gap-3 px-4 sm:px-1 md:px-2 lg:px-4">
                <RemarkRing remark={`${state.timerData.accuracy}%`} caption="正确率" percentage={state.timerData.accuracy} />
                <RemarkRing remark={timeString} caption="章节耗时" />
                <RemarkRing remark={state.timerData.wpm + ''} caption="WPM" />
              </div>
              <div className="z-10 ml-6 flex-1 overflow-visible rounded-xl bg-indigo-50 dark:bg-gray-700">
                <div className="customized-scrollbar z-20 ml-8 mr-1 flex h-80 flex-row flex-wrap content-start gap-4 overflow-y-auto overflow-x-hidden pr-7 pt-9">
                  {wrongWords.map((word, index) => (
                    <WordChip key={`${index}-${word.name}`} word={word} />
                  ))}
                </div>
                <div className="align-center flex w-full flex-row justify-start rounded-b-xl bg-indigo-200 px-4 dark:bg-indigo-400">
                  <ConclusionBar mistakeLevel={mistakeLevel} mistakeCount={wrongWords.length} />
                </div>
              </div>
              <div className="ml-2 flex flex-col items-center justify-end gap-3 text-xl">
                <AuthorButton />
                {!isReviewMode && !isMarkdownPractice && (
                  <>
                    <ShareButton />
                    <IexportWords fontSize={18} className="cursor-pointer text-gray-500" onClick={exportWords}></IexportWords>
                  </>
                )}
                <IconXiaoHongShu
                  fontSize={15}
                  className="cursor-pointer text-gray-500 hover:text-red-500 focus:outline-none"
                  onClick={(e) => {
                    handleOpenInfoPanel('redBook')
                    e.currentTarget.blur()
                  }}
                />

                <button
                  onClick={(e) => {
                    handleOpenInfoPanel('donate')
                    e.currentTarget.blur()
                  }}
                  className="cursor-pointer"
                  type="button"
                  title="捐赠我们的项目"
                >
                  <IconCoffee fontSize={17} className={`text-gray-500 hover:text-amber-500  focus:outline-none ${styles.imgShake}`} />
                </button>

                <button
                  onClick={(e) => {
                    handleOpenInfoPanel('community')
                    e.currentTarget.blur()
                  }}
                  className="cursor-pointer text-gray-500 dark:text-gray-400"
                  type="button"
                  title="加入我们的社区"
                >
                  <IconWechat fontSize={16} className="text-gray-500 hover:text-green-500 focus:outline-none" />
                </button>

                <a href="https://github.com/RealKai42/qwerty-learner" target="_blank" rel="noreferrer" className="leading-[0px]">
                  <IconGithub fontSize={16} className="text-gray-500 hover:text-green-800 focus:outline-none" />
                </a>
              </div>
            </div>
            <div className="mt-10 flex w-full justify-center gap-5 px-5 text-xl">
              {!isReviewMode && !isMarkdownPractice && (
                <>
                  <Tooltip content="快捷键：shift + enter">
                    <button
                      className="my-btn-primary h-12 border-2 border-solid border-gray-300 bg-white text-base text-gray-700 dark:border-gray-700 dark:bg-gray-600 dark:text-white dark:hover:bg-gray-700"
                      type="button"
                      onClick={dictationButtonHandler}
                      title="默写本章节"
                    >
                      默写本章节
                    </button>
                  </Tooltip>
                  <Tooltip content="快捷键：space">
                    <button
                      className="my-btn-primary h-12 border-2 border-solid border-gray-300 bg-white text-base text-gray-700 dark:border-gray-700 dark:bg-gray-600 dark:text-white dark:hover:bg-gray-700"
                      type="button"
                      onClick={repeatButtonHandler}
                      title="重复本章节"
                    >
                      重复本章节
                    </button>
                  </Tooltip>
                </>
              )}
              {!isLastChapter && (!isReviewMode || listPractice) && !isMarkdownPractice && (
                <Tooltip content="快捷键：enter">
                  <button
                    className={`{ isLastChapter ? 'cursor-not-allowed opacity-50' : ''} my-btn-primary h-12 text-base font-bold `}
                    type="button"
                    onClick={nextButtonHandler}
                    title="下一章节"
                  >
                    下一章节
                  </button>
                </Tooltip>
              )}

              {isReviewMode && (!listPractice || isListLastChapter) && (
                <button
                  className="my-btn-primary h-12 text-base font-bold"
                  type="button"
                  onClick={onNavigateToGallery}
                  title="练习其他章节"
                >
                  练习其他章节
                </button>
              )}

              {isMarkdownPractice && (
                <>
                  {!isMarkdownLastChapter && (
                    <button className="my-btn-primary h-12 text-base font-bold" type="button" onClick={mdNextButtonHandler} title="下一章">
                      下一章
                    </button>
                  )}
                  <button
                    className="my-btn-primary h-12 border-2 border-solid border-gray-300 bg-white text-base text-gray-700 dark:border-gray-700 dark:bg-gray-600 dark:text-white dark:hover:bg-gray-700"
                    type="button"
                    onClick={repeatMarkdownHandler}
                  >
                    再练一次
                  </button>
                  <button
                    className="my-btn-primary h-12 text-base font-bold"
                    type="button"
                    onClick={exitButtonHandler}
                    title="返回 Markdown 页面"
                  >
                    返回 Markdown 页
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </Transition>
    </div>
  )
}

export default ResultScreen
