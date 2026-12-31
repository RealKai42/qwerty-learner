import SaveFailed from '../../Sentence/components/SaveFailed'
import VoiceNotice from '../../Sentence/components/VoiceNotice'
import PhoneDots from '../../Sentence/phone/PhoneDots'
import type { DotState } from '../../Sentence/phone/PhoneDots'
import PhoneTextPractice from '../../Sentence/phone/PhoneTextPractice'
import { PhoneTyper } from '../../Sentence/phone/PhoneTyper'
import TextResults from '../../Sentence/phone/TextResults'
import { TextLanguageProvider, useTextLanguage } from '../../Sentence/textLanguage'
import { getHeading, isStarted } from '../article'
import ArticleSource from '../components/ArticleSource'
import type { OwnArticleActions } from '../study/components/ArticleEntry'
import type { OwnResultsProps } from '../study/useOwnResults'
import { useOwnResults } from '../study/useOwnResults'
import { useArticlePage } from '../useArticlePage'
import type { ArticlePracticeProps } from '../useArticlePractice'
import { useArticlePractice } from '../useArticlePractice'
import type { ArticleResultsProps, ArticleResultsView } from '../useArticleResults'
import { useArticleResults } from '../useArticleResults'
import PartSheet from './PartSheet'
import ViewRow from './ViewRow'
import HintButton from '@/components/phone/HintButton'
import PhoneFrame from '@/components/phone/PhoneFrame'
import PhoneNotice from '@/components/phone/PhoneNotice'
import PhoneWaiting from '@/components/phone/PhoneWaiting'
import PracticeHeader from '@/components/phone/PracticeHeader'
import { runWhenClosed } from '@/hooks/useCloseOnBack'
import { useIsAfterChapter } from '@/hooks/useLeaveArticle'
import SaveFailureNotice from '@/pages/Typing/components/SaveFailureNotice'
import { AfterPaint } from '@/pages/Typing/phone/AfterPaint'
import PhoneMenu from '@/pages/Typing/phone/PhoneMenu'
import type { LibraryArticle } from '@/resources/articles'
import { getByline } from '@/resources/articles'
import { articleConfigAtom } from '@/store/articleAtom'
import type { IArticleProgress } from '@/utils/db/articles'
import { useAtomValue } from 'jotai'
import type { ComponentProps } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'

const MAX_TROUBLE_WORDS = 9
/** More marks than this are too small to see. */
const MAX_DOTS = 40

/** One article on a phone. What is typed, and what is kept of it, is the same as on a computer. */
export default function PhoneArticlePage({ id, own }: { id: string; own?: OwnArticleActions }) {
  const { t, i18n } = useTranslation()
  const page = useArticlePage({ id, onReload: own?.onReload })
  const { article, status, round, mode, isTyping, isWhole, practice, outcome, results, readAloud, leave, index } = page
  const isAfterChapter = useIsAfterChapter()
  const [openSheet, setOpenSheet] = useState<'parts' | 'menu'>()
  const close = () => setOpenSheet(undefined)
  const [later] = useState(() => new AfterPaint())

  /** What the last key has done comes first. */
  const settle = () => {
    later.flush()
    readAloud.stop()
  }
  const open = (sheet: 'parts' | 'menu') => {
    settle()
    setOpenSheet(sheet)
  }
  if (status === 'missing') return <Navigate to="/articles" replace />

  const name = (article?.library ? (i18n.language === 'en' ? article.library.title : article.library.titleZh) : article?.text?.name) ?? ''
  const hasParts = isTyping && isWhole && !!article && article.starts.length > 1
  const isOwnText = !!article?.text && isTyping && !page.isExercise
  const place = !article
    ? undefined
    : !isTyping
      ? { detail: t(article.library?.chapterText ? 'chapterText.name' : 'article.others') }
      : !isWhole
        ? { detail: practice?.label }
        : hasParts
          ? toPlace('part', article.starts.filter((start) => start <= index).length, article.starts.length)
          : toPlace('line', index + 1, article.lines.length)

  function toPlace(kind: 'part' | 'line', number: number, total: number) {
    return {
      detail: t(
        kind === 'part'
          ? article?.text
            ? 'study.sectionOf'
            : 'article.partOf'
          : article?.text
            ? 'study.sentenceOf'
            : 'article.sentenceOf',
        { number, total },
      ),
      shortDetail: t(`phone.short.${kind}`, { number, total }),
    }
  }

  return (
    <TextLanguageProvider value={page.language}>
      <PhoneFrame hasKeys={isTyping}>
        {page.hasSaveFailed ? <SaveFailed text={t('article.saveFailed')} onRetry={page.saveAgain} /> : <SaveFailureNotice />}
        <header className="shrink-0">
          <PracticeHeader
            tab={isAfterChapter ? 'words' : 'articles'}
            place={{ name, ...place }}
            onPlace={isTyping ? () => open('parts') : () => leave()}
            onTab={() => {
              settle()
              leave()
            }}
            onMenu={() => open('menu')}
          />
          {article && round && (
            <PartSheet
              isOpen={openSheet === 'parts'}
              onClose={close}
              article={article}
              name={name}
              results={round.results}
              index={index}
              hasParts={hasParts}
              onRestart={isWhole && isStarted(round.progress) ? () => page.restart() : undefined}
              onWords={isOwnText && own ? () => runWhenClosed(() => own.onWords(round.progress)) : undefined}
              onGoTo={page.goTo}
              onLeave={() => runWhenClosed(leave)}
            />
          )}
          <PhoneMenu isOpen={openSheet === 'menu'} onClose={close} isText />
        </header>
        {isOwnText && (
          <ViewRow
            value="type"
            onChange={() => {
              settle()
              page.read()
            }}
          />
        )}
        {isTyping && mode && (
          <VoiceNotice isDictation={mode === 'dictation'} way={article?.library ? 'translation' : 'copy'} {...page.voiceNotice} />
        )}
        {status === 'failed' ? (
          <PhoneNotice
            title={t('article.loadFailed')}
            detail={t('practice.loadFailedDetail')}
            actions={[
              { text: t('article.back'), onClick: () => leave() },
              { text: t('common.retry'), onClick: page.reload },
            ]}
          />
        ) : page.isLoading || !article || !practice || (outcome && !results) ? (
          <PhoneWaiting />
        ) : outcome && results ? (
          <Results
            key={outcome.round}
            article={article}
            outcome={outcome}
            results={results}
            onOpen={page.openArticle}
            onLeave={leave}
            onRestart={page.restart}
            onGoOn={page.typeRest}
            onExercise={page.startExercise}
            progress={round?.progress}
            onReopen={page.reopen}
          />
        ) : (
          <Practice
            {...practice}
            key={practice.key}
            later={later}
            action={
              !page.isExercise &&
              mode && <HintButton hints={page.hints} value={mode} mode={mode} onChange={page.setMode} beforeOpen={settle} />
            }
            notice={page.notice}
            onListen={page.listen}
          />
        )}
      </PhoneFrame>
    </TextLanguageProvider>
  )
}

type PracticeProps = ArticlePracticeProps & {
  later: AfterPaint
} & Pick<ComponentProps<typeof PhoneTextPractice>, 'action' | 'notice' | 'onListen'>

function Practice({ later, action, notice, onListen, ...props }: PracticeProps) {
  const { article, indexes, mode, results, label, nextText, readAloud } = props
  const { t, i18n } = useTranslation()
  const language = useTextLanguage()
  const { isTranslationShown } = useAtomValue(articleConfigAtom)
  const practice = useArticlePractice(props, (lines, _, events) => new PhoneTyper(lines, events, (work) => later.add(work)))
  const { typer, current, step, goOn, partIndexes, getPartEnd } = practice
  const { lines, starts, library } = article
  const isWhole = label === undefined

  const dotStart = Math.floor(Math.max(0, partIndexes.indexOf(indexes[current])) / MAX_DOTS) * MAX_DOTS
  const dots = partIndexes.slice(dotStart, dotStart + MAX_DOTS).map((index): DotState => {
    const result = results.get(lines[index].id)
    return index === indexes[current] ? 'current' : !result ? 'open' : result.mistakes.length > 0 ? 'missed' : 'right'
  })
  const heading = getHeading(article)

  return (
    <PhoneTextPractice
      typer={typer}
      later={later}
      heading={
        isWhole &&
        heading && (
          <>
            <h1 translate="no" className="text-[17px] leading-snug font-semibold wrap-break-word text-foreground">
              {heading}
            </h1>
            {library && (
              <p className="text-[13px] text-muted-foreground">
                {library.chapterText
                  ? `${library.titleZh}${t('common.comma')}${t('chapterText.byAI')}`
                  : getByline(library, i18n.language === 'en')}
              </p>
            )}
          </>
        )
      }
      getLine={(line) => {
        const index = indexes[line]
        const { id, text, zh, paragraph } = lines[index]
        const number = isWhole && starts.length > 1 ? starts.indexOf(index) + 1 : 0
        const end = getPartEnd(line)
        return {
          text,
          mode,
          // The Chinese is what is typed from, whatever the setting says.
          zh: isTranslationShown || mode === 'translation' ? zh : undefined,
          part: number > 0 ? t('article.part', { number }) : undefined,
          isParagraph: isWhole && index > 0 && lines[index - 1].paragraph !== paragraph,
          targets: library?.chapterText?.words,
          isPast: results.has(id),
          note: end && (
            <>
              <span className="shrink-0 font-medium text-success">{t('article.partDone', { number: end.number })}</span>
              <span className="truncate">
                {`${end.wpm} WPM${t('common.comma')}${end.accuracy}%`}
                {end.words.length > 0 && `${t('common.comma')}${t('article.stuck')} `}
                <span lang={language} translate="no" className="font-mono">
                  {end.words.join(', ')}
                </span>
              </span>
            </>
          ),
        }
      }}
      dots={<PhoneDots parts={[dots]} typer={typer} />}
      action={action}
      notice={notice}
      readAloud={readAloud}
      onListen={onListen}
      onBack={current > 0 ? () => step(-1) : undefined}
      onForward={goOn}
      lastText={nextText && t('study.reading.next')}
    />
  )
}

type ResultsProps = ArticleResultsProps & { progress?: IArticleProgress; onReopen: () => void }

function Results({ progress, onReopen, ...props }: ResultsProps) {
  const { article, outcome } = props
  if (article.text && progress?.study && outcome.kind !== 'open')
    return <OwnResults {...props} article={{ ...article, text: article.text }} progress={progress} onReopen={onReopen} />
  return <LibraryResults {...props} />
}

function LibraryResults(props: ArticleResultsProps) {
  const { library } = props.article
  return <ResultsView {...useArticleResults(props)} library={props.outcome.kind === 'open' ? undefined : library} />
}

function OwnResults(props: OwnResultsProps) {
  return <ResultsView {...useOwnResults(props)} />
}

function ResultsView({ library, ...results }: ArticleResultsView & { library?: LibraryArticle }) {
  const { title, place, facts, troubleTitle, troubleWords, findMeaning, shareSource, main, others } = results
  return (
    <TextResults
      {...{ title, place, facts, troubleTitle, findMeaning, shareSource, main, others }}
      troubleWords={troubleWords.slice(0, MAX_TROUBLE_WORDS)}
      notes={[]}
    >
      {library && <ArticleSource library={library} className="mt-5" />}
    </TextResults>
  )
}
