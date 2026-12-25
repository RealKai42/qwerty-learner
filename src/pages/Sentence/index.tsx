import DictGroupButton from './components/DictGroupButton'
import HintSwitcher from './components/HintSwitcher'
import Practice from './components/Practice'
import Results from './components/Results'
import SentenceSetting from './components/SentenceSetting'
import VoiceNotice from './components/VoiceNotice'
import type { Session } from './session'
import { getItems } from './session'
import { useReadAloud } from './useReadAloud'
import { useSentenceBook } from './useSentences'
import { readHistory, useSession } from './useSession'
import { useSentenceInvite } from '@/components/Donation'
import Header from '@/components/Header'
import Layout from '@/components/Layout'
import PageContent from '@/components/PageContent'
import { EmptyMessage } from '@/components/PageFrame'
import PracticeSidebar from '@/components/PracticeSidebar'
import Tooltip from '@/components/Tooltip'
import { OUTLINE_BUTTON, PRIMARY_BUTTON, TOOL_BUTTON, TOOL_ICON, TOOL_OFF } from '@/components/ui/styles'
import { useNextPageState } from '@/hooks/useBackToPractice'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { getDictionaryName } from '@/i18n/dictionary'
import type { SentenceLocationState } from '@/pages/Gallery-N/hooks/useOpenChapter'
import BrandMenu from '@/pages/Typing/components/BrandMenu'
import MoreMenu from '@/pages/Typing/components/MoreMenu'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import KeyboardNotice from '@/pages/Typing/components/WordPanel/components/KeyboardNotice'
import { idDictionaryMap } from '@/resources/dictionary'
import { hotkeyConfigAtom } from '@/store'
import { SENTENCE_HINTS, sentenceConfigAtom, sentenceDictIdAtom } from '@/store/sentenceAtom'
import type { ISentenceRecord } from '@/utils/db/sentences'
import { saveSentence, saveUnsavedSentences } from '@/utils/db/sentences'
import { withHotkey } from '@/utils/hotkeys'
import { countDueTomorrow } from '@/utils/review/sentences'
import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import IconVolume from '~icons/tabler/volume'

export default function SentencePage() {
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
  const config = useAtomValue(sentenceConfigAtom)
  // A setting from a backup can be anything.
  const hint = SENTENCE_HINTS.includes(config.hint) ? config.hint : 'auto'
  const hotkeyConfig = useAtomValue(hotkeyConfigAtom)
  const needsKeyboard = useNeedsKeyboard()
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

  const openGallery = () => navigate('/gallery', { state: nextPageState })

  const group = state && book && state.group < book.groups.length ? state.group : undefined
  const hasMore = !!book && nextGroup !== undefined && nextGroup < book.groups.length
  const isEmpty = book && book.groups.length === 0
  const isFinished = session && getItems(session).length === 0
  const readAloudLabel = withHotkey(t('sentence.readAloud'), hotkeyConfig.pronounce)
  const isLoading = !hasFailed && !isEmpty && !isFinished && !needsKeyboard && !session
  const isTyping = !!state && !isEmpty && !isFinished && !shownResult && !needsKeyboard

  return (
    <Layout>
      <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>}>
        <DictGroupButton
          dictionary={dictionary}
          book={book}
          group={group}
          seen={state?.history.seen ?? NO_WORDS}
          onChange={(index) => index !== group && goToGroup(index)}
        />
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:gap-1.5">
          <HintSwitcher />
          <Tooltip content={readAloudLabel} placement="bottom">
            <button
              type="button"
              disabled={!isTyping}
              className={`${TOOL_BUTTON} ${TOOL_OFF} disabled:pointer-events-none disabled:opacity-40`}
              aria-label={readAloudLabel}
              onClick={(e) => {
                e.currentTarget.blur()
                readAloud.readCurrent()
              }}
            >
              <IconVolume className={TOOL_ICON} />
            </button>
          </Tooltip>
          <SentenceSetting />
          <MoreMenu />
        </div>
      </Header>
      {hasSaveFailed && (
        <div
          role="alert"
          className="flex w-full items-center justify-center gap-4 bg-amber-50 px-6 py-2 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-50"
        >
          <span>{t('sentence.saveFailed')}</span>
          <button type="button" className="shrink-0 font-medium underline" onClick={() => track(saveUnsavedSentences())}>
            {t('sentence.saveAgain')}
          </button>
        </div>
      )}
      {/* The records matter more than the place. */}
      {!hasSaveFailed && <SaveFailureNotice />}
      {isTyping && <VoiceNotice isAsked={hasAskedForVoice} onClose={() => setHasAskedForVoice(false)} />}
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center">
        <PracticeSidebar />
        <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!isLoading}>
          {hasFailed ? (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
              <p className="text-lg font-medium text-gray-700 dark:text-gray-200">{t('sentence.loadFailed')}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('practice.loadFailedDetail')}</p>
              <button type="button" className={`mt-2 ${PRIMARY_BUTTON}`} onClick={reload}>
                {t('common.retry')}
              </button>
            </div>
          ) : isEmpty || isFinished ? (
            <div className="flex flex-1 flex-col items-center justify-center pb-16">
              <div className="flex">
                <EmptyMessage
                  title={t(isEmpty ? 'sentence.empty' : 'sentence.result.finishedDictionary')}
                  detail={isEmpty ? t('sentence.emptyDetail') : getDictionaryName(dictionary)}
                />
              </div>
              <div className="-mt-10 flex gap-3">
                <button type="button" className={PRIMARY_BUTTON} onClick={openGallery}>
                  {t('sentence.chooseDictionary')}
                </button>
                <button type="button" className={OUTLINE_BUTTON} onClick={() => (isEmpty ? openDict('cet4') : goToGroup(0))}>
                  {t(isEmpty ? 'sentence.openDefault' : 'sentence.result.restart')}
                </button>
              </div>
            </div>
          ) : needsKeyboard ? (
            <div className="flex flex-1 items-center">
              <KeyboardNotice />
            </div>
          ) : !state || !session ? (
            <Loading />
          ) : shownResult ? (
            <Results
              session={shownResult.session}
              title={[getDictionaryName(dictionary), group !== undefined && t('sentence.group', { number: group + 1 })]
                .filter(Boolean)
                .join(' · ')}
              dueTomorrow={shownResult.dueTomorrow}
              hasMore={hasMore}
              isBackToEarlier={hasMore && nextGroup < state.group}
              onNext={() => (hasMore ? goToGroup(nextGroup) : openGallery())}
              onRestart={() => goToGroup(0)}
              onRetry={(items) => retry(shownResult.session, items)}
            />
          ) : (
            <Practice
              key={session.id}
              session={session}
              sentences={state.prepared.sentences}
              readAloud={readAloud}
              onRecord={onRecord}
              onFinish={onFinish}
            />
          )}
        </PageContent>
      </div>
    </Layout>
  )
}

/** Only a slow connection gets to see it. */
function Loading() {
  return (
    <div className="flex flex-1 items-center">
      <div
        role="status"
        className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-indigo-400 border-r-transparent motion-reduce:animate-[spin_1.5s_linear_infinite]"
      />
    </div>
  )
}

const NO_WORDS: ReadonlySet<string> = new Set()
