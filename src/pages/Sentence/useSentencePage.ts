import type { Session } from './session'
import { getItems } from './session'
import { useReadAloud } from './useReadAloud'
import { useSentenceBook } from './useSentences'
import { readHistory, useSession } from './useSession'
import { useSentenceInvite } from '@/components/Donation'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import type { SentenceLocationState } from '@/pages/Gallery-N/hooks/useOpenChapter'
import { idDictionaryMap } from '@/resources/dictionary'
import type { SentenceHint } from '@/store/sentenceAtom'
import { SENTENCE_HINTS, sentenceConfigAtom, sentenceDictIdAtom } from '@/store/sentenceAtom'
import type { ISentenceRecord } from '@/utils/db/sentences'
import { saveSentence, saveUnsavedSentences } from '@/utils/db/sentences'
import { countDueTomorrow } from '@/utils/review/sentences'
import { useAtom } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'

/** The sentences of a dictionary: which ones are next, their records, and what comes after them. A computer and a phone show it in their own way. */
export function useSentencePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const nextPageState = useNextPageState()
  const location = useLocation()
  useDocumentTitle(t('sentence.switch.sentences'))
  const [chosenDictId, chooseDict] = useAtom(sentenceDictIdAtom)
  // Another tab can change the dictionary of the words. The sentences on show stay until the next visit.
  const [dictId, setDictId] = useState(chosenDictId)
  const openDict = (id: string) => {
    chooseDict(id)
    setDictId(id)
  }
  const [config, setConfig] = useAtom(sentenceConfigAtom)
  // A setting from a backup can be anything.
  const hint = SENTENCE_HINTS.includes(config.hint) ? config.hint : 'auto'
  const setHint = (hint: SentenceHint) => setConfig((old) => ({ ...old, hint }))
  const dictionary = idDictionaryMap[dictId]

  // Used once. A refresh must not go back to the chapter.
  const [chosenChapter] = useState(() => (location.state as SentenceLocationState | null)?.chapter)
  useEffect(() => {
    if (location.state) navigate('.', { replace: true, state: null })
  }, [location.state, navigate])

  const { book, hasFailed, retry: reload } = useSentenceBook(dictId)
  const { state, nextGroup, goToGroup, finish, retry } = useSession({ dictId, book, hint, chosenChapter })
  const voice = useReadAloud()
  const [hasAskedForVoice, setHasAskedForVoice] = useState(false)
  const readAloud = useMemo(
    () => ({
      ...voice,
      readCurrent: () => {
        setHasAskedForVoice(true)
        voice.readCurrent()
      },
    }),
    [voice],
  )

  const [result, setResult] = useState<{ session: Session; dueTomorrow?: number }>()
  const session = state?.prepared.session
  // The result belongs to the session on show. A new one takes its place.
  const shownResult = result?.session.id === session?.id ? result : undefined

  useSentenceInvite(shownResult?.session)

  const [hasSaveFailed, setHasSaveFailed] = useState(false)
  const track = (saving: Promise<unknown>) =>
    saving.then(
      () => setHasSaveFailed(false),
      (error) => {
        console.error('保存句子记录时出错：', error)
        setHasSaveFailed(true)
      },
    )
  // Some records can be left from the last visit.
  const trackRef = useRef(track)
  useEffect(() => {
    trackRef.current(saveUnsavedSentences())
  }, [])

  const onRecord = (record: Omit<ISentenceRecord, 'id' | 'timeStamp'>) => {
    track(saveSentence(record))
  }

  const onFinish = async (finished: Session) => {
    readAloud.stopSentence()
    finish(finished)
    setResult({ session: finished })
    const dueTomorrow = countDueTomorrow(await readHistory())
    setResult((old) => (old?.session === finished ? { ...old, dueTomorrow } : old))
  }

  const isOtherLanguage = !['en', 'code'].includes(dictionary.language)
  const openGallery = () => navigate('/gallery', { state: nextPageState })

  const group = state && book && state.group < book.groups.length ? state.group : undefined
  const hasMore = !!book && nextGroup !== undefined && nextGroup < book.groups.length
  const isEmpty = book && book.groups.length === 0
  const isFinished = session && getItems(session).length === 0
  const isLoading = !hasFailed && !isEmpty && !isFinished && !session
  const isTyping = !!state && !isEmpty && !isFinished && !shownResult

  return {
    dictionary,
    openDict,
    openGallery,
    hint,
    setHint,
    book,
    hasFailed,
    reload,
    prepared: state?.prepared,
    seen: state?.history.seen ?? NO_WORDS,
    group,
    goToGroup,
    /** Where the button after the results leads. */
    next: {
      hasMore,
      isBackToEarlier: hasMore && group !== undefined && nextGroup < group,
      go: () => (hasMore ? goToGroup(nextGroup) : openGallery()),
    },
    retry,
    result: shownResult,
    onRecord,
    onFinish,
    readAloud,
    voiceNotice: { isAsked: hasAskedForVoice, onClose: () => setHasAskedForVoice(false), onLeaveDictation: () => setHint('translation') },
    hasSaveFailed,
    saveAgain: () => track(saveUnsavedSentences()),
    isEmpty,
    // A dictionary of another language may have sentences, which are shown with its words only.
    isOtherLanguage,
    openWords: () => navigate('/'),
    emptyTitle: isOtherLanguage ? 'sentence.notEnglish' : 'sentence.empty',
    isFinished,
    isLoading,
    isTyping,
  }
}

const NO_WORDS: ReadonlySet<string> = new Set()
