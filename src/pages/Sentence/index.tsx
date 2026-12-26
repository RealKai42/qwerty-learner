import DictGroupButton from './components/DictGroupButton'
import HintSwitcher from './components/HintSwitcher'
import Practice from './components/Practice'
import ReadAloudButton from './components/ReadAloudButton'
import Results from './components/Results'
import SaveFailed from './components/SaveFailed'
import SentenceSetting from './components/SentenceSetting'
import VoiceNotice from './components/VoiceNotice'
import { useSentencePage } from './useSentencePage'
import Header from '@/components/Header'
import Layout from '@/components/Layout'
import PageContent from '@/components/PageContent'
import { EmptyMessage } from '@/components/PageFrame'
import PracticeSidebar from '@/components/PracticeSidebar'
import { OUTLINE_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import { useNeedsKeyboard } from '@/hooks/useNeedsKeyboard'
import { getDictionaryName } from '@/i18n/dictionary'
import BrandMenu from '@/pages/Typing/components/BrandMenu'
import MoreMenu from '@/pages/Typing/components/MoreMenu'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import KeyboardNotice from '@/pages/Typing/components/WordPanel/components/KeyboardNotice'
import { SENTENCE_HINTS } from '@/store/sentenceAtom'
import { useTranslation } from 'react-i18next'

export default function SentencePage() {
  const { t } = useTranslation()
  const page = useSentencePage()
  const { dictionary, hint, setHint, book, prepared, group, goToGroup, result, readAloud, isEmpty, isFinished } = page
  const session = prepared?.session
  const needsKeyboard = useNeedsKeyboard()
  const isTyping = page.isTyping && !needsKeyboard

  return (
    <Layout>
      <Header renderBrand={(className, content) => <BrandMenu className={className}>{content}</BrandMenu>}>
        <DictGroupButton
          dictionary={dictionary}
          book={book}
          group={group}
          seen={page.seen}
          onChange={(index) => index !== group && goToGroup(index)}
        />
        <div className="ml-auto flex shrink-0 items-center gap-0.5 lg:gap-1.5">
          <HintSwitcher hints={SENTENCE_HINTS} value={hint} onChange={setHint} />
          <ReadAloudButton isDisabled={!isTyping} onClick={readAloud.readCurrent} />
          <SentenceSetting label={t('sentence.settings.title')} />
          <MoreMenu />
        </div>
      </Header>
      {page.hasSaveFailed && <SaveFailed text={t('sentence.saveFailed')} onRetry={page.saveAgain} />}
      {/* The records matter more than the place. */}
      {!page.hasSaveFailed && <SaveFailureNotice />}
      {isTyping && <VoiceNotice isDictation={hint === 'dictation'} way="translation" {...page.voiceNotice} />}
      <div className="relative flex min-h-0 w-full flex-1 flex-col items-center">
        <PracticeSidebar />
        <PageContent className="flex min-h-0 w-full flex-1 flex-col items-center" isReady={!page.isLoading || needsKeyboard}>
          {page.hasFailed ? (
            <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
              <p className="text-lg font-medium text-gray-700 dark:text-gray-200">{t('sentence.loadFailed')}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{t('practice.loadFailedDetail')}</p>
              <button type="button" className={`mt-2 ${PRIMARY_BUTTON}`} onClick={page.reload}>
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
                <button type="button" className={PRIMARY_BUTTON} onClick={page.openGallery}>
                  {t('sentence.chooseDictionary')}
                </button>
                <button type="button" className={OUTLINE_BUTTON} onClick={() => (isEmpty ? page.openDict('cet4') : goToGroup(0))}>
                  {t(isEmpty ? 'sentence.openDefault' : 'sentence.result.restart')}
                </button>
              </div>
            </div>
          ) : needsKeyboard ? (
            <div className="flex flex-1 items-center">
              <KeyboardNotice />
            </div>
          ) : !session ? (
            <Loading />
          ) : result ? (
            <Results
              session={result.session}
              title={[getDictionaryName(dictionary), group !== undefined && t('sentence.group', { number: group + 1 })]
                .filter(Boolean)
                .join(' · ')}
              dictionaryName={getDictionaryName(dictionary)}
              dueTomorrow={result.dueTomorrow}
              hasMore={page.next.hasMore}
              isBackToEarlier={page.next.isBackToEarlier}
              onNext={page.next.go}
              onRestart={() => goToGroup(0)}
              onRetry={(items) => page.retry(result.session, items)}
            />
          ) : (
            <Practice
              key={session.id}
              session={session}
              sentences={prepared.sentences}
              readAloud={readAloud}
              onRecord={page.onRecord}
              onFinish={page.onFinish}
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
