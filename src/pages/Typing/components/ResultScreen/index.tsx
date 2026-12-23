import { beginIgnoringRepeatSpace } from '../../repeatSpace'
import { TypingContext, TypingStateActionType } from '../../store'
import ShareButton from '../ShareButton'
import WrongWordRow from './WrongWordRow'
import kai from '@/assets/kai.jpg'
import Tooltip from '@/components/Tooltip'
import { GHOST_BUTTON, ICON_BUTTON, OUTLINE_BUTTON, PRIMARY_BUTTON, TEXT_LINK } from '@/components/ui/styles'
import { getDictionaryName } from '@/i18n/dictionary'
import {
  currentChapterAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  infoPanelStateAtom,
  isReviewModeAtom,
  randomConfigAtom,
  reviewModeInfoAtom,
  wordDictationConfigAtom,
} from '@/store'
import { WORD_BOOK_ID } from '@/store/wordBookAtom'
import type { InfoPanelType } from '@/typings'
import { formatDuration, getChapterName, recordOpenInfoPanelAction } from '@/utils'
import { isDialogOpen } from '@/utils/hotkeys'
import { Transition } from '@headlessui/react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import IconX from '~icons/tabler/x'

/** Space does nothing for this long after the results appear, in milliseconds. */
const SPACE_GRACE_TIME = 600

const panels = ['redBook', 'community', 'donate'] as const

const ResultScreen = () => {
  const { t } = useTranslation()
  const shownAtRef = useRef(Date.now())
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state, dispatch } = useContext(TypingContext)!

  const setWordDictationConfig = useSetAtom(wordDictationConfigAtom)
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const isWordBook = currentDictInfo.id === WORD_BOOK_ID
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const setInfoPanelState = useSetAtom(infoPanelStateAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const navigate = useNavigate()

  const [{ returnTo }, setReviewModeInfo] = useAtom(reviewModeInfoAtom)
  const setCurrentDictId = useSetAtom(currentDictIdAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)

  useEffect(() => {
    // tick a zero timer to calc the stats
    dispatch({ type: TypingStateActionType.TICK_TIMER, addTime: 0 })
  }, [dispatch])

  const exportWords = useCallback(() => {
    const { words, userInputLogs } = state.chapterData
    const exportData = userInputLogs.map((log) => {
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
        writeFileXLSX(wb, `${getDictionaryName(currentDictInfo)} ${getChapterName(currentDictInfo, currentChapter)}.xlsx`)
      })
      .catch(() => {
        console.log('写入 xlsx 模块导入失败')
      })
  }, [currentChapter, currentDictInfo, state.chapterData])

  const wrongWords = useMemo(() => {
    return state.chapterData.userInputLogs
      .filter((log) => log.wrongCount > 0)
      .map((log) => ({ word: state.chapterData.words[log.index], wrongCount: log.wrongCount }))
      .filter(({ word }) => word !== undefined)
      .sort((a, b) => b.wrongCount - a.wrongCount)
  }, [state.chapterData.userInputLogs, state.chapterData.words])

  const isLastChapter = useMemo(() => {
    return currentChapter >= currentDictInfo.chapterCount - 1
  }, [currentChapter, currentDictInfo])

  const wordCount = state.chapterData.words.length
  const isMostlyCorrect = wordCount - wrongWords.length >= wordCount * 0.85
  const summary =
    wrongWords.length === 0
      ? t('result.allCorrect')
      : t(isMostlyCorrect ? 'result.onlyWrong' : 'result.needPractice', { total: wrongWords.length })

  const repeatButtonHandler = useCallback(async () => {
    if (isReviewMode) {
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
  }, [isReviewMode, setWordDictationConfig, dispatch, randomConfig.isOpen])

  const dictationButtonHandler = useCallback(async () => {
    if (isReviewMode) {
      return
    }

    setWordDictationConfig((old) => ({ ...old, isOpen: true, openBy: 'auto' }))
    dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: randomConfig.isOpen })
  }, [isReviewMode, setWordDictationConfig, dispatch, randomConfig.isOpen])

  const nextButtonHandler = useCallback(() => {
    if (isReviewMode) {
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
    if (!isLastChapter) {
      setCurrentChapter((old) => old + 1)
      dispatch({ type: TypingStateActionType.NEXT_CHAPTER })
    } else if (isWordBook) {
      navigate('/word-book')
    }
  }, [dispatch, isLastChapter, isReviewMode, isWordBook, navigate, setCurrentChapter, setWordDictationConfig])

  const leaveReview = useCallback(() => {
    if (returnTo) setCurrentDictId(returnTo.dictId)
    setCurrentChapter(returnTo?.chapter ?? 0)
    setReviewModeInfo((old) => ({ ...old, isReviewMode: false, returnTo: undefined }))
  }, [returnTo, setCurrentChapter, setCurrentDictId, setReviewModeInfo])

  const exitButtonHandler = useCallback(() => {
    if (isReviewMode) {
      leaveReview()
    } else {
      dispatch({ type: TypingStateActionType.REPEAT_CHAPTER, shouldShuffle: false })
    }
  }, [dispatch, isReviewMode, leaveReview])

  const onNavigateToGallery = useCallback(() => {
    leaveReview()
    navigate('/gallery')
  }, [leaveReview, navigate])

  useHotkeys(
    'enter',
    () => {
      isReviewMode ? onNavigateToGallery() : nextButtonHandler()
    },
    { preventDefault: true, ignoreEventWhen: isDialogOpen },
  )

  useHotkeys('esc', (event) => {
    // A dialog above the results closes itself on the same key.
    if (!event.defaultPrevented && !isDialogOpen()) exitButtonHandler()
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key !== ' ' && event.code !== 'Space') return
      if (isDialogOpen()) return

      // Capture runs before Firefox chooses a new focus target for this key.
      event.preventDefault()
      event.stopImmediatePropagation()
      // A Space meant for the last word must not throw the results away.
      if (Date.now() - shownAtRef.current < SPACE_GRACE_TIME) return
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
    { preventDefault: true, ignoreEventWhen: isDialogOpen },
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
      <div className="fixed inset-0 bg-black/25 dark:bg-black/50"></div>
      <Transition show={true} appear enter="ease-out duration-200" enterFrom="opacity-0 scale-[0.98]" enterTo="opacity-100 scale-100">
        <div className="relative flex min-h-screen items-center justify-center p-4">
          <section
            aria-label={t('result.label')}
            className="relative w-full max-w-2xl rounded-xl bg-white px-9 pb-6 pt-8 text-gray-900 shadow-2xl dark:bg-gray-800 dark:text-gray-100"
          >
            <button
              type="button"
              className={`absolute right-3 top-3 ${ICON_BUTTON}`}
              onClick={exitButtonHandler}
              aria-label={t('common.close')}
              title={t(isReviewMode ? 'result.exitReview' : 'result.closeHint')}
            >
              <IconX className="h-5 w-5" />
            </button>

            <h2 className="text-[22px] font-semibold leading-8">
              {isReviewMode ? t('result.reviewFinished') : t('result.finished', { name: getChapterName(currentDictInfo, currentChapter) })}
            </h2>
            <p className="mt-0.5 text-[15px] text-gray-500 dark:text-gray-400">
              {t('result.wordCount', { dictionary: getDictionaryName(currentDictInfo), total: wordCount })}
              <span>{summary}</span>
            </p>

            <dl className="mt-6 flex gap-12">
              <Metric value={`${state.timerData.accuracy}%`} name={t('result.accuracy')} />
              <Metric value={formatDuration(state.timerData.time)} name={t('result.time')} />
              <Metric value={`${state.timerData.wpm}`} name="WPM" />
            </dl>

            {wrongWords.length > 0 && (
              <ul className="customized-scrollbar -mx-2.5 mt-6 max-h-[min(17rem,35vh)] divide-y divide-gray-200 overflow-y-auto border-y border-gray-200 px-2.5 dark:divide-gray-700 dark:border-gray-700">
                {wrongWords.map(({ word, wrongCount }, index) => (
                  <WrongWordRow key={`${index}-${word.name}`} word={word} wrongCount={wrongCount} />
                ))}
              </ul>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2">
              {!isReviewMode && (
                <>
                  <Tooltip content={t('result.space')}>
                    <button className={OUTLINE_BUTTON} type="button" onClick={repeatButtonHandler}>
                      {t('result.repeat')}
                    </button>
                  </Tooltip>
                  <Tooltip content="Shift + Enter">
                    <button className={OUTLINE_BUTTON} type="button" onClick={dictationButtonHandler}>
                      {t('result.dictation')}
                    </button>
                  </Tooltip>
                  <ShareButton />
                  <button className={GHOST_BUTTON} type="button" onClick={exportWords}>
                    {t('errorBook.export')}
                  </button>
                </>
              )}
              <div className="ml-auto">
                {isReviewMode ? (
                  <button className={`gap-2 ${PRIMARY_BUTTON}`} type="button" onClick={onNavigateToGallery} aria-label={t('result.others')}>
                    {t('result.others')}
                    <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                  </button>
                ) : isLastChapter && isWordBook ? (
                  <button className={`gap-2 ${PRIMARY_BUTTON}`} type="button" onClick={nextButtonHandler} aria-label={t('wordBook.back')}>
                    {t('wordBook.back')}
                    <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                  </button>
                ) : isLastChapter ? (
                  <button className={PRIMARY_BUTTON} type="button" onClick={() => navigate('/gallery')}>
                    {t('result.otherDictionary')}
                  </button>
                ) : (
                  <button className={`gap-2 ${PRIMARY_BUTTON}`} type="button" onClick={nextButtonHandler} aria-label={t('result.next')}>
                    {t('result.next')}
                    <kbd className="font-sans text-xs font-normal opacity-75">Enter</kbd>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
              <a className={`flex items-center gap-1.5 ${TEXT_LINK}`} href="https://kaiyi.cool" target="_blank" rel="noreferrer">
                <img src={kai} alt="" className="h-5 w-5 rounded-full" />
                {t('result.author')}
              </a>
              {panels.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={TEXT_LINK}
                  onClick={(e) => {
                    handleOpenInfoPanel(type)
                    e.currentTarget.blur()
                  }}
                >
                  {t(`footer.links.${type}`)}
                </button>
              ))}
              <a className={TEXT_LINK} href="https://github.com/RealKai42/qwerty-learner" target="_blank" rel="noreferrer">
                GitHub
              </a>
            </div>
          </section>
        </div>
      </Transition>
    </div>
  )
}

function Metric({ value, name }: { value: string; name: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{name}</dt>
      <dd className="text-[32px] font-semibold tabular-nums leading-10">{value}</dd>
    </div>
  )
}

export default ResultScreen
