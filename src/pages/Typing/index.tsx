import Layout from '../../components/Layout'
import AllKnown from './components/AllKnown'
import PracticeHeader from './components/PracticeHeader'
import ResultScreen from './components/ResultScreen'
import SaveFailureNotice from './components/SaveFailureNotice'
import Speed from './components/Speed'
import WordList from './components/WordList'
import WordPanel from './components/WordPanel'
import { useChapterProgress } from './hooks/useChapterProgress'
import { useChapterReview } from './hooks/useChapterReview'
import { useConfetti } from './hooks/useConfetti'
import { useSkipKnownChapters } from './hooks/useKnownChapters'
import { useNewestReviewRecord } from './hooks/useNewestReviewRecord'
import { useWordList } from './hooks/useWordList'
import PhoneTyping from './phone/PhoneTyping'
import { showChapter } from './shownChapter'
import { TypingStateActionType, getStateToSave, initialState, typingReducer } from './store'
import TypingProvider from './store/TypingProvider'
import { donationDialogAtom, useChapterInvite } from '@/components/Donation'
import { LoadingUI } from '@/components/Loading'
import PageContent from '@/components/PageContent'
import PracticeSidebar from '@/components/PracticeSidebar'
import { Button } from '@/components/ui/button'
import { useIsPhone } from '@/hooks/useIsPhone'
import { useStableCallback } from '@/hooks/useStableCallback'
import { preloadPages } from '@/pages'
import { idDictionaryMap } from '@/resources/dictionary'
import {
  currentChapterAtom,
  currentDictIdAtom,
  currentDictInfoAtom,
  infoPanelStateAtom,
  isReviewModeAtom,
  missedPracticeAtom,
  randomConfigAtom,
} from '@/store'
import { restoreCountAtom } from '@/store/backupStateAtom'
import { openChapterAtom, savedPlaceAtom } from '@/store/dictPlaceAtom'
import { leaveFinishedAtom } from '@/store/leaveFinishedAtom'
import { isLegal } from '@/utils'
import { preloadChapterTexts } from '@/utils/chapterTexts'
import { useSaveChapterRecord } from '@/utils/db'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import { readHangulKey } from '@/utils/hangul'
import { isKeyForControl, isKeyTaken, leaveControl } from '@/utils/hotkeys'
import { useMixPanelChapterLogUploader } from '@/utils/mixpanel'
import { holdResults } from '@/utils/openResults'
import { moveMisfiledRecords } from '@/utils/review/moveMisfiledRecords'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import type React from 'react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useImmerReducer } from 'use-immer'

/** In milliseconds. */
const MAX_TICK_DELAY = 5000

const App: React.FC = () => {
  const { t } = useTranslation()
  const isPhone = useIsPhone()
  const [state, dispatch] = useImmerReducer(typingReducer, structuredClone(initialState))
  useNewestReviewRecord()
  const { words, chapterWords, isLoading: isLoadingDict, error, retry } = useWordList()
  // Right after a switch, the state still holds the words of the previous dictionary. A copy of this in another
  // state would lag behind, and a tap or key in between would be lost.
  const isLoading = chapterWords.length === 0 || state.chapterData.words.length === 0

  const currentDictId = useAtomValue(currentDictIdAtom)
  const currentChapter = useAtomValue(currentChapterAtom)
  const { id: currentDictInfoId, language } = useAtomValue(currentDictInfoAtom)
  const getSavedPlace = useAtomValue(savedPlaceAtom)
  const openChapter = useSetAtom(openChapterAtom)
  const randomConfig = useAtomValue(randomConfigAtom)
  const isReviewMode = useAtomValue(isReviewModeAtom)
  const [missedPractice, setMissedPractice] = useAtom(missedPracticeAtom)
  const chapterLogUploader = useMixPanelChapterLogUploader(state)
  const saveChapterRecord = useSaveChapterRecord()
  const isFollowingRef = useRef(false)
  const stateToSave = useMemo(() => getStateToSave(state), [state])
  const getSavedProgress = useChapterProgress(words, chapterWords, stateToSave, isFollowingRef)

  // The word that a chapter goes on with, when the user has come back to it from another one.
  const [resumedIndex, setResumedIndex] = useState<number>()

  const restoreCount = useAtomValue(restoreCountAtom)

  // 在组件挂载和currentDictId改变时，检查当前字典是否存在，如果不存在，则将其重置为默认值
  useEffect(() => {
    // currentDictInfoAtom 找不到词典时会返回 cet4，此时两个 id 不一致
    if (currentDictInfoId === currentDictId) return
    const reset = () => openChapter({ dictId: 'cet4', chapter: 0, progress: null, ...getSavedPlace('cet4') })
    if (!isCustomDictId(currentDictId)) {
      reset()
      return
    }
    // A dictionary of the user that this tab does not know yet, or that did not fit into localStorage.
    let isCancelled = false
    import('@/utils/db/custom-dicts')
      .then(({ refreshIndex }) => refreshIndex())
      .catch(() => undefined)
      .then(() => {
        if (!isCancelled && !(currentDictId in idDictionaryMap)) reset()
      })
    return () => {
      isCancelled = true
    }
  }, [currentDictId, currentDictInfoId, getSavedPlace, openChapter])

  useEffect(() => {
    const onBlur = () => {
      dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
    }
    window.addEventListener('blur', onBlur)

    return () => {
      window.removeEventListener('blur', onBlur)
    }
  }, [dispatch])

  const isDonationOpen = useAtomValue(donationDialogAtom) !== null
  const isInfoPanelOpen = Object.values(useAtomValue(infoPanelStateAtom)).some(Boolean) || isDonationOpen
  useEffect(() => {
    if (isInfoPanelOpen) dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: false })
  }, [isInfoPanelOpen, dispatch])

  // A layout effect, so that a key counts from the moment the word is on show.
  useLayoutEffect(() => {
    // The result screen owns Enter and Space. A letter there must not resume the timer. A phone starts with its own keys.
    if (state.isTyping || state.isFinished || isPhone) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (isKeyTaken(e) || isKeyForControl(e)) return
      // With an input method on, the key itself does not tell its letter.
      const key = (language === 'ko' && readHangulKey(e)) || e.key
      if (!isLoading && key !== 'Enter' && (isLegal(key) || key === ' ') && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        dispatch({ type: TypingStateActionType.SET_IS_TYPING, payload: true, key })
      }
    }
    window.addEventListener('keydown', onKeyDown)

    return () => window.removeEventListener('keydown', onKeyDown)
  }, [state.isTyping, state.isFinished, isLoading, isPhone, language, dispatch])

  useLayoutEffect(() => {
    if (state.isTyping) leaveControl()
  }, [state.isTyping])

  // A layout effect, so that the words of the previous chapter are never on show for the new one: a key in between
  // would go to the wrong word, or be lost when the new words arrive.
  useLayoutEffect(() => {
    if (words !== undefined) {
      const savedProgress = getSavedProgress()
      const isFromOtherChapter = showChapter(isReviewMode ? 'review' : `${currentDictId}/${currentChapter}`)
      // The words of the user can change in another tab. The results stay on show.
      if ((state.isFinished || state.reviewedChapter) && !isFromOtherChapter && isCustomDictId(currentDictId)) return
      setMissedPractice(null)
      // The words of the same chapter can be set up again while the message is on show.
      setResumedIndex((old) => (isFromOtherChapter || old === savedProgress?.index ? savedProgress?.index : undefined))
      if (savedProgress) {
        dispatch({
          type: TypingStateActionType.SETUP_CHAPTER,
          payload: { words: savedProgress.words, shouldShuffle: false, initialIndex: savedProgress.index, stats: savedProgress.stats },
        })
        return
      }

      dispatch({
        type: TypingStateActionType.SETUP_CHAPTER,
        payload: { words, shouldShuffle: randomConfig.isOpen },
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, restoreCount])

  // The user went on with this chapter in another tab. Going on from the old word here would lose that place.
  const followOtherTabRef = useRef<() => void>()
  followOtherTabRef.current = () => {
    if (state.isTyping || stateToSave.isFinished || state.reviewedChapter || missedPractice) return
    const saved = getSavedProgress()
    // With other words than here, this tab is about to hear of them, and sets up the chapter then.
    if (!saved || saved.isChanged) return
    isFollowingRef.current = true
    // At once. React would do it after the next key, and the word would lose the letter that was typed by then.
    flushSync(() =>
      dispatch({
        type: TypingStateActionType.SETUP_CHAPTER,
        payload: { words: saved.words, shouldShuffle: false, initialIndex: saved.index, stats: saved.stats },
      }),
    )
  }
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === 'chapterProgress') followOtherTabRef.current?.()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // The last word can be on show for a moment before the results. The user can step back from it, and finish the chapter again.
  const recordedPracticeRef = useRef<number>()
  // A layout effect, so that Enter right after the last letter does not open the next chapter first.
  useLayoutEffect(() => {
    if (!stateToSave.isFinished || recordedPracticeRef.current === stateToSave.practiceId) return
    recordedPracticeRef.current = stateToSave.practiceId
    saveChapterRecord(stateToSave)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateToSave.isFinished])

  useLayoutEffect(() => {
    // After the words from earlier, the results are the ones of the same chapter again.
    if (state.isFinished && !state.review && !missedPractice) chapterLogUploader()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.isFinished])

  const isReviewNext = useChapterReview(state, dispatch, chapterWords)
  // What the page shows. The words from earlier follow the last one without the results in between.
  const shownState = isReviewNext ? { ...state, isFinished: false } : state

  // Until the results are gone, this tab stays where it is, and so do the others.
  const hasResults = stateToSave.isFinished || state.reviewedChapter !== undefined || missedPractice !== null
  useEffect(() => (hasResults ? holdResults() : undefined), [hasResults])
  const leaveFinished = useSetAtom(leaveFinishedAtom)
  const hasResultsRef = useRef(false)
  hasResultsRef.current = hasResults
  useEffect(
    () => () => {
      if (hasResultsRef.current) leaveFinished()
    },
    [leaveFinished],
  )

  // The part of a second that a pause cuts off counts after it. Many short pauses would raise the speed otherwise.
  const unfinishedSecondRef = useRef(0)
  useEffect(() => {
    // 启动计时器
    if (!state.isTyping) return
    let lastTick = Date.now() - unfinishedSecondRef.current
    let timer = 0
    const wait = () => {
      timer = window.setTimeout(
        () => {
          const now = Date.now()
          // A late timer catches up. After the computer slept, it does not.
          lastTick = now - lastTick > MAX_TICK_DELAY ? now : lastTick + 1000
          dispatch({ type: TypingStateActionType.TICK_TIMER })
          wait()
        },
        Math.max(0, lastTick + 1000 - Date.now()),
      )
    }
    wait()
    return () => {
      window.clearTimeout(timer)
      unfinishedSecondRef.current = Math.min(Math.max(Date.now() - lastTick, 0), 999)
    }
  }, [state.isTyping, dispatch])

  useEffect(() => {
    if (isLoadingDict) return
    // The practice comes first: its words are there, and the first pronunciation has had time to start.
    const timer = window.setTimeout(() => {
      preloadPages()
      preloadChapterTexts(currentDictId)
      moveMisfiledRecords().catch((error) => console.error('整理练习记录时出错：', error))
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [isLoadingDict, currentDictId])

  useConfetti(shownState.isFinished && state.chapterData.correctCount > 0)
  useChapterInvite(shownState)

  const { words: practiceWords } = state.chapterData
  const hasOnlyKnown = chapterWords.length > 0 && words.length === 0 && practiceWords.length === 0
  const isAllKnown = !useSkipKnownChapters(hasOnlyKnown && !!state.isGoingOn, dispatch) && hasOnlyKnown
  // Right after a switch, the state still holds the words of the previous chapter.
  const skippedCount = !missedPractice && chapterWords.includes(practiceWords[0]) ? chapterWords.length - practiceWords.length : 0

  const emptyListText = isAllKnown
    ? t('knownWords.allKnown', { total: chapterWords.length })
    : t(error ? 'practice.loadFailed' : 'wordList.loading')

  const getState = useStableCallback(() => state)
  // The same element, so that a key does not render the sidebar.
  const sidebar = useMemo(
    () => (
      <PracticeSidebar>
        <WordList skippedCount={skippedCount} emptyText={emptyListText} />
      </PracticeSidebar>
    ),
    [skippedCount, emptyListText],
  )

  if (isPhone) {
    return (
      <TypingProvider state={shownState} dispatch={dispatch}>
        <PhoneTyping
          isLoading={isLoading}
          hasFailed={!!error}
          onRetry={retry}
          allKnownCount={isAllKnown ? chapterWords.length : undefined}
          resumedIndex={resumedIndex}
        />
      </TypingProvider>
    )
  }

  return (
    <TypingProvider state={shownState} dispatch={dispatch}>
      {shownState.isFinished && <ResultScreen />}
      <SaveFailureNotice />
      <Layout>
        <PracticeHeader isLoading={isLoading} getState={getState} resumedIndex={resumedIndex} />
        <div className="relative flex h-full w-full flex-1 flex-col items-center justify-center pb-4">
          {sidebar}
          <PageContent className="relative flex w-full flex-1 flex-col items-center" isReady={isAllKnown || !isLoading || !!error}>
            <div className="flex w-full grow items-center justify-center">
              {isAllKnown ? (
                <AllKnown key={currentChapter} total={chapterWords.length} />
              ) : isLoading && error ? (
                <div role="alert" className="flex flex-col items-center gap-2 text-center">
                  <p className="text-lg font-medium text-secondary-foreground">{t('practice.loadFailed')}</p>
                  <p className="text-sm text-muted-foreground">{t('practice.loadFailedDetail')}</p>
                  <Button type="button" className="mt-2" onClick={retry}>
                    {t('common.retry')}
                  </Button>
                </div>
              ) : isLoading ? (
                <div className="flex flex-col items-center justify-center">
                  <LoadingUI />
                </div>
              ) : (
                !shownState.isFinished && <WordPanel skippedCount={skippedCount} />
              )}
            </div>
            {!shownState.isFinished && <Speed />}
          </PageContent>
        </div>
      </Layout>
    </TypingProvider>
  )
}

export default App
