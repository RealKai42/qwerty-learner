import Layout from '../../components/Layout'
import { DictChapterButton } from './components/DictChapterButton'
import MdMistakePanel from './components/MdMistakePanel'
import PronunciationSwitcher from './components/PronunciationSwitcher'
import ResultScreen from './components/ResultScreen'
import Speed from './components/Speed'
import StartButton from './components/StartButton'
import Switcher from './components/Switcher'
import TypingQuickLevelPanel from './components/TypingQuickLevelPanel'
import TypingUndoPanel from './components/TypingUndoPanel'
import WordList from './components/WordList'
import WordPanel from './components/WordPanel'
import WrongWordsPractice from './components/WrongWordsPractice'
import { useConfetti } from './hooks/useConfetti'
import { useWordList } from './hooks/useWordList'
import { TypingContext, TypingStateActionType, initialState, typingReducer } from './store'
import { DonateCard } from '@/components/DonateCard'
import Header from '@/components/Header'
import Tooltip from '@/components/Tooltip'
import ReadingSettings from '@/pages/Center/components/ReadingSettings'
import { idDictionaryMap } from '@/resources/dictionary'
import {
  currentChapterAtom,
  currentDictIdAtom,
  isMarkdownPracticeAtom,
  isReviewModeAtom,
  isWordListCenterOpenAtom,
  listPracticeAtom,
  markdownPracticeAtom,
  listPageMemoryAtom,
  mdPageMemoryAtom,
  randomConfigAtom,
  mdMaxTokensPerUnitAtom,
  nextChapterRetryWordsAtom,
  reviewModeInfoAtom,
} from '@/store'
import type { WordWithIndex } from '@/typings'
import { IsDesktop, isLegal } from '@/utils'
import { db, useSaveChapterRecord } from '@/utils/db'
import { useMixPanelChapterLogUploader } from '@/utils/mixpanel'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useImmerReducer } from 'use-immer'

const App: React.FC = () => {
  const [state, dispatch] = useImmerReducer(typingReducer, structuredClone(initialState))
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const { words } = useWordList()

  const [currentDictId, setCurrentDictId] = useAtom(currentDictIdAtom)
  const setCurrentChapter = useSetAtom(currentChapterAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const chapterLogUploader = useMixPanelChapterLogUploader(state)
  const saveChapterRecord = useSaveChapterRecord()

  const reviewModeInfo = useAtomValue(reviewModeInfoAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const isWordListCenterOpen = useAtomValue(isWordListCenterOpenAtom)
  const isMarkdownPractice = useAtomValue(isMarkdownPracticeAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const setMdPageMemory = useSetAtom(mdPageMemoryAtom)
  const setListPageMemory = useSetAtom(listPageMemoryAtom)
  const nextChapterRetryWords = useAtomValue(nextChapterRetryWordsAtom)
  const mdMaxTokensPerUnit = useAtomValue(mdMaxTokensPerUnitAtom)
  const setNextChapterRetryWords = useSetAtom(nextChapterRetryWordsAtom)
  const pendingRetryWordsRef = useRef<WordWithIndex[]>([])
  const activePracticeKeyRef = useRef('')

  useEffect(() => {
    // 检测用户设备
    if (!IsDesktop()) {
      setTimeout(() => {
        alert(
          ' Qwerty Learner 目的为提高键盘工作者的英语输入效率，目前暂未适配移动端，希望您使用桌面端浏览器访问。如您使用的是 Ipad 等平板电脑设备，可以使用外接键盘使用本软件。',
        )
      }, 500)
    }
  }, [])

  // 在组件挂载和currentDictId改变时，检查当前字典是否存在，如果不存在，则将其重置为默认值
  useEffect(() => {
    const id = currentDictId
    if (!(id in idDictionaryMap)) {
      setCurrentDictId('cet4')
      // MD 练习的章节由 mdPageMemory 决定，不能被词典初始化重置；
      // 首渲染 markdownPractice 可能还没从 storage 初始化，用 localStorage 兜底判断
      const hasMarkdownPractice = markdownPractice !== null || Boolean(window.localStorage.getItem('markdownPracticeInfo'))
      if (!hasMarkdownPractice) {
        setCurrentChapter(0)
      }
      return
    }
  }, [currentDictId, isMarkdownPractice, markdownPractice, setCurrentChapter, setCurrentDictId])

  const skipWord = useCallback(() => {
    dispatch({ type: TypingStateActionType.SKIP_WORD })
  }, [dispatch])

  useEffect(() => {
    const onBlur = () => {
      dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    }
    window.addEventListener('blur', onBlur)

    return () => {
      window.removeEventListener('blur', onBlur)
    }
  }, [dispatch])

  useEffect(() => {
    state.chapterData.words?.length > 0 ? setIsLoading(false) : setIsLoading(true)
  }, [state.chapterData.words])

  useEffect(() => {
    // The result screen owns Enter and Space. A letter there must not resume the timer.
    if (state.isTyping || state.isFinished) return

    const onKeyDown = (e: KeyboardEvent) => {
      // 列表弹窗打开时不响应「按键开始」
      if (isWordListCenterOpen) return

      // 输入框里的按键属于输入本身，不应该开始练习或阻止默认行为
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return

      if (!isLoading && (isLegal(e.key) || e.key === ' ' || e.key === 'Enter') && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true })
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state.isTyping, state.isFinished, isLoading, dispatch, isWordListCenterOpen])

  useEffect(() => {
    if (!isMarkdownPractice || !markdownPractice) return
    const key = String(markdownPractice.listId)
    setMdPageMemory((old) => (old[key] === currentChapter ? old : { ...old, [key]: currentChapter }))
  }, [currentChapter, isMarkdownPractice, markdownPractice, setMdPageMemory])

  useEffect(() => {
    if (!listPractice) return
    const key = String(listPractice.listId)
    setListPageMemory((old) => (old[key] === currentChapter ? old : { ...old, [key]: currentChapter }))
  }, [currentChapter, listPractice, setListPageMemory])

  useEffect(() => {
    pendingRetryWordsRef.current = nextChapterRetryWords
  }, [nextChapterRetryWords])

  useEffect(() => {
    if (words !== undefined) {
      // 同一章内词单统计更新会重新生成 words 数组，但词序/内容没变；
      // 不能因此重设章节，否则正在输入的词会被重置。
      const practiceKey = [
        isMarkdownPractice
          ? `md:${markdownPractice?.listId ?? ''}`
          : isReviewMode
          ? `review:${listPractice?.listId ?? ''}`
          : `dict:${currentDictId}`,
        currentChapter,
        isMarkdownPractice ? mdMaxTokensPerUnit : '',
      ].join(':')
      // 同一练习 key 只初始化一次：统计更新导致的 words 变化不能重设当前章节。
      if (activePracticeKeyRef.current === practiceKey && state.chapterData.words.length > 0) return
      activePracticeKeyRef.current = practiceKey

      const pending = pendingRetryWordsRef.current
      const allWords =
        pending.length > 0 ? [...words, ...pending.map((item, index) => ({ ...item, index: words.length + index, retry: true }))] : words

      const initialIndex = isReviewMode && !listPractice && reviewModeInfo.reviewRecord?.index ? reviewModeInfo.reviewRecord.index : 0

      dispatch({
        type: TypingStateActionType.SETUP_CHAPTER,
        payload: { words: allWords, shouldShuffle: randomConfig.isOpen, initialIndex },
      })
      if (pending.length > 0) {
        pendingRetryWordsRef.current = []
        setNextChapterRetryWords([])
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words])

  useEffect(() => {
    // 当用户完成章节后且完成 word Record 数据保存，记录 chapter Record 数据,
    if (state.isFinished && !state.isSavingRecord) {
      if (!isMarkdownPractice) {
        chapterLogUploader()
        saveChapterRecord(state)
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isFinished, state.isSavingRecord])

  useEffect(() => {
    // 启动计时器
    let intervalId: number
    if (state.isTyping) {
      intervalId = window.setInterval(() => {
        dispatch({ type: TypingStateActionType.TICK_TIMER })
      }, 1000)
    }
    return () => clearInterval(intervalId)
  }, [state.isTyping, dispatch])

  const setListPractice = useSetAtom(listPracticeAtom)
  const listPracticeRecordedRef = useRef(false)

  useEffect(() => {
    listPracticeRecordedRef.current = false
  }, [listPractice])

  useEffect(() => {
    if (!state.isFinished || !listPractice || listPracticeRecordedRef.current) return
    if (!isReviewMode && !isMarkdownPractice) return
    listPracticeRecordedRef.current = true
    void (async () => {
      // 全量重练只用于自测，不推进列表的周期计数；
      // MD 的章节由 practiceCount 派生，完成时不计数，避免结果页重算
      if (isReviewMode && listPractice.countPractice !== false) {
        const list = await db.wordLists.get(listPractice.listId)
        if (list) {
          const field = listPractice.countMode === 'dictation' ? 'dictationPracticeCount' : 'practiceCount'
          const current = field === 'dictationPracticeCount' ? list.dictationPracticeCount : list.practiceCount
          await db.wordLists.update(listPractice.listId, { [field]: (current ?? 0) + 1 })
        }
      }
      // 保留 listPractice 到结果页，供章节切换和「下一章」使用。
    })()
  }, [isMarkdownPractice, isReviewMode, listPractice, setListPractice, state.isFinished])

  useConfetti(state.isFinished)

  return (
    <TypingContext.Provider value={{ state: state, dispatch }}>
      {state.isFinished && <DonateCard />}
      {state.isFinished && <ResultScreen />}
      <Layout>
        <Header>
          <DictChapterButton />
          <PronunciationSwitcher />
          {isMarkdownPractice && <ReadingSettings hideAutoRead />}
          <Switcher />
          <WrongWordsPractice />
          <StartButton isLoading={isLoading} />
          <Tooltip content="跳过该词">
            <button
              className={`${
                state.isShowSkip ? 'bg-orange-400' : 'invisible w-0 bg-gray-300 px-0 opacity-0'
              } my-btn-primary transition-all duration-300 `}
              onClick={skipWord}
            >
              Skip
            </button>
          </Tooltip>
        </Header>
        <div className="mx-auto flex h-full w-full max-w-[1536px] flex-1 flex-col items-center justify-center overflow-hidden pb-5">
          <div className="relative mx-auto flex h-full min-h-0 w-full max-w-[1536px] flex-col items-center overflow-hidden">
            <div className="flex min-h-0 w-full flex-grow items-center justify-center overflow-hidden">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center ">
                  <div
                    className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid  border-indigo-400 border-r-transparent align-[-0.125em] motion-reduce:animate-[spin_1.5s_linear_infinite]"
                    role="status"
                  ></div>
                </div>
              ) : (
                !state.isFinished && <WordPanel />
              )}
            </div>
            <div className="typing-speed flex w-full justify-center">
              <Speed />
            </div>
          </div>
        </div>
        <MdMistakePanel />
        <TypingQuickLevelPanel />
        <TypingUndoPanel />
      </Layout>
      <WordList />
    </TypingContext.Provider>
  )
}

export default App
