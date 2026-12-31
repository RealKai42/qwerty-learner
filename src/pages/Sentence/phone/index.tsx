import SaveFailed from '../components/SaveFailed'
import SentenceSource from '../components/SentenceSource'
import VoiceNotice from '../components/VoiceNotice'
import { useSentencePage } from '../useSentencePage'
import type { PracticeProps } from '../useSentencePractice'
import { useSentencePractice } from '../useSentencePractice'
import { getTargets } from '../useSentences'
import { useSessionResults } from '../useSessionResults'
import GroupSheet from './GroupSheet'
import PhoneDots from './PhoneDots'
import type { DotState } from './PhoneDots'
import PhoneTextPractice from './PhoneTextPractice'
import { PhoneTyper } from './PhoneTyper'
import TextResults from './TextResults'
import HintButton from '@/components/phone/HintButton'
import PhoneFrame from '@/components/phone/PhoneFrame'
import PhoneNotice from '@/components/phone/PhoneNotice'
import PhoneWaiting from '@/components/phone/PhoneWaiting'
import PracticeHeader from '@/components/phone/PracticeHeader'
import { usePhonePractice } from '@/components/phone/usePhonePractice'
import { getDictionaryName } from '@/i18n/dictionary'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import { AfterPaint } from '@/pages/Typing/phone/AfterPaint'
import PhoneMenu from '@/pages/Typing/phone/PhoneMenu'
import { SENTENCE_HINTS } from '@/store/sentenceAtom'
import type { SentenceMode } from '@/utils/db/sentences'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

const MAX_TROUBLE_WORDS = 9

/** The sentences of a dictionary on a phone. What is typed, and what is kept of it, is the same as on a computer. */
export default function PhoneSentencePage() {
  const { t } = useTranslation()
  const page = useSentencePage()
  const { dictionary, hint, setHint, book, prepared, group, goToGroup, result, readAloud, isEmpty, isFinished } = page
  const session = prepared?.session
  const [openSheet, setOpenSheet] = useState<'groups' | 'menu'>()
  const close = () => setOpenSheet(undefined)
  const [later] = useState(() => new AfterPaint())
  usePhonePractice()

  /** What the last key has done comes first. */
  const settle = () => {
    later.flush()
    readAloud.stop()
  }
  const open = (sheet: 'groups' | 'menu') => {
    settle()
    setOpenSheet(sheet)
  }
  const dictionaryName = getDictionaryName(dictionary)

  return (
    <PhoneFrame hasKeys={page.isTyping}>
      {page.hasSaveFailed ? <SaveFailed text={t('sentence.saveFailed')} onRetry={page.saveAgain} /> : <SaveFailureNotice />}
      <header className="shrink-0">
        <PracticeHeader
          tab="sentences"
          place={{
            name: dictionaryName,
            detail: group === undefined ? undefined : t('sentence.group', { number: group + 1 }),
            shortDetail: group === undefined ? undefined : t('phone.short.group', { number: group + 1 }),
          }}
          onPlace={() => open('groups')}
          onMenu={() => open('menu')}
        />
        <GroupSheet
          isOpen={openSheet === 'groups'}
          onClose={close}
          dictionary={dictionary}
          book={book}
          group={group}
          seen={page.seen}
          onChange={goToGroup}
          onOpenGallery={page.openGallery}
        />
        <PhoneMenu isOpen={openSheet === 'menu'} onClose={close} isText />
      </header>
      {page.isTyping && <VoiceNotice isDictation={hint === 'dictation'} way="translation" {...page.voiceNotice} />}
      {page.hasFailed ? (
        <PhoneNotice
          title={t('sentence.loadFailed')}
          detail={t('practice.loadFailedDetail')}
          actions={[{ text: t('common.retry'), onClick: page.reload }]}
        />
      ) : isEmpty || isFinished ? (
        <PhoneNotice
          title={t(isEmpty ? page.emptyTitle : 'sentence.result.finishedDictionary')}
          detail={isEmpty ? t(page.isOtherLanguage ? 'sentence.otherLanguageDetail' : 'sentence.emptyDetail') : dictionaryName}
          actions={[
            isEmpty
              ? { text: t('sentence.openDefault'), onClick: () => page.openDict('cet4') }
              : { text: t('sentence.result.restart'), onClick: () => goToGroup(0) },
            isEmpty && page.isOtherLanguage
              ? { text: t('sentence.backToWords'), onClick: page.openWords }
              : { text: t('sentence.chooseDictionary'), onClick: page.openGallery },
          ]}
        />
      ) : !session ? (
        <PhoneWaiting />
      ) : result ? (
        <Results page={page} result={result} dictionaryName={dictionaryName} />
      ) : (
        <Practice
          key={session.id}
          later={later}
          getAction={(mode) => <HintButton hints={SENTENCE_HINTS} value={hint} mode={mode} onChange={setHint} beforeOpen={settle} />}
          session={session}
          sentences={prepared.sentences}
          readAloud={readAloud}
          onRecord={page.onRecord}
          onFinish={page.onFinish}
        />
      )}
    </PhoneFrame>
  )
}

type PhonePracticeProps = PracticeProps & {
  later: AfterPaint
  getAction: (mode: SentenceMode) => ReactNode
}

function Practice({ later, getAction, ...props }: PhonePracticeProps) {
  const { t } = useTranslation()
  const { sentences, readAloud } = props
  const { typer, items, session, step, skip } = useSentencePractice(
    props,
    (lines, _, events) => new PhoneTyper(lines, events, (work) => later.add(work)),
  )
  // The view of a word is drawn again when its targets are other ones.
  const [targets] = useState(() => sentences.map((sentence) => getTargets(sentence).map((word) => word.toLowerCase())))

  const { parts, results, index: current } = session
  const getPartName = (part: number) => {
    const { name, mode } = parts[part]
    return t(name === 'single' ? `sentence.parts.single.${mode}` : `sentence.parts.${name}`)
  }
  const dots = parts.map((_, part) =>
    items.flatMap((item, line): DotState[] => {
      if (item.part !== part) return []
      const result = results[item.key]
      return [line === current ? 'current' : !result ? 'open' : result.mistakes.length > 0 ? 'missed' : 'right']
    }),
  )

  return (
    <PhoneTextPractice
      typer={typer}
      later={later}
      getLine={(line) => {
        const { key, mode, part, indexInPart } = items[line]
        const sentence = sentences[line]
        const { word, zh, en, tatoeba } = sentence
        return {
          text: en,
          mode,
          zh,
          // The button above the keys names the way of the first one. Another part says why the same sentences come again.
          part: indexInPart === 0 && part > 0 ? getPartName(part) : undefined,
          targets: targets[line],
          isPast: !!results[key],
          note: (
            <>
              <span className="min-w-0 truncate">
                <strong lang="en" translate="no" className="mr-2 font-mono text-[15px] font-semibold text-brand">
                  {word.name}
                </strong>
                {word.trans.join('；')}
              </span>
              <span className="ml-auto shrink-0">
                <SentenceSource tatoeba={tatoeba} />
              </span>
            </>
          ),
        }
      }}
      dots={<PhoneDots parts={dots} typer={typer} />}
      action={getAction(items[current].mode)}
      readAloud={readAloud}
      onListen={readAloud.readCurrent}
      onBack={items[current - 1]?.part === items[current].part ? () => step(-1) : undefined}
      onForward={skip}
    />
  )
}

type ResultsProps = {
  page: ReturnType<typeof useSentencePage>
  result: NonNullable<ReturnType<typeof useSentencePage>['result']>
  dictionaryName: string
}

function Results({ page, result, dictionaryName }: ResultsProps) {
  const { t } = useTranslation()
  const { book, group, goToGroup, next, retry } = page
  const { session, dueTomorrow } = result
  const { title, facts, troubleWords, missed, shareSource } = useSessionResults(session, dictionaryName)
  return (
    <TextResults
      title={title}
      place={[dictionaryName, group !== undefined && t('sentence.group', { number: group + 1 })].filter(Boolean).join(t('common.comma'))}
      facts={facts}
      troubleWords={troubleWords.slice(0, MAX_TROUBLE_WORDS)}
      findMeaning={(text) => {
        const sentence = book?.sentences.get(text) ?? book?.sentences.get(text.toLowerCase())
        return sentence && { word: sentence.word, dict: session.dictId }
      }}
      shareSource={shareSource}
      notes={[
        next.isBackToEarlier && t('sentence.result.earlier'),
        !next.hasMore && t('sentence.result.finishedDictionary'),
        !!dueTomorrow && t('sentence.result.tomorrow', { total: dueTomorrow }),
      ]}
      others={[
        ...(missed.length > 0
          ? [{ text: t('sentence.result.retry', { total: missed.length }), onClick: () => retry(session, missed) }]
          : []),
        ...(next.hasMore ? [] : [{ text: t('sentence.result.restart'), onClick: () => goToGroup(0) }]),
      ]}
      main={{ text: t(next.hasMore ? 'sentence.result.more' : 'sentence.result.others'), onClick: next.go }}
    />
  )
}
