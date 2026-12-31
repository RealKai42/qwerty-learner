import { SentenceTyper } from '../../Sentence/SentenceTyper'
import AwayButton from '../../Sentence/components/AwayButton'
import TotalsRow from '../../Sentence/components/TotalsRow'
import { useTextLanguage } from '../../Sentence/textLanguage'
import { usePracticeKeys } from '../../Sentence/usePracticeKeys'
import { takeKeys } from '../study/heldKeys'
import type { ArticlePracticeProps } from '../useArticlePractice'
import { useArticlePractice } from '../useArticlePractice'
import ArticleDots from './ArticleDots'
import ArticleFlow, { GoOnKey } from './ArticleFlow'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import LetterKeyboard from '@/pages/Typing/components/WordPanel/components/LetterKeyboard'
import { articleConfigAtom } from '@/store/articleAtom'
import { useAtomValue } from 'jotai'
import { useEffect, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

/** Two quick presses of Enter open the article. The second one must not leave out a sentence. In milliseconds. */
const MIN_TIME_TO_SKIP = 500

function NextKeyKeyboard({ typer, language }: { typer: SentenceTyper; language: 'ko' | 'ru' }) {
  return <LetterKeyboard language={language} nextKey={useSyncExternalStore(typer.subscribe, () => typer.nextKey)} />
}

/** Types an article, or some sentences of it. Another round or way to type needs a new key. */
export default function ArticlePractice(props: ArticlePracticeProps) {
  const { article, indexes, mode, results, label, nextText, readAloud } = props
  const { t } = useTranslation()
  const language = useTextLanguage()
  const { isTranslationShown } = useAtomValue(articleConfigAtom)
  const isJustShown = useIsJustShown(MIN_TIME_TO_SKIP)
  const practice = useArticlePractice(props, (lines, getSettings, events) => new SentenceTyper(lines, getSettings, events))
  const { typer, current, typed, goTo, step, goOn, part, partIndexes, partResults, getPartEnd } = practice

  const { isAway, comeBack, hasTypedRef } = usePracticeKeys({
    typer,
    language,
    readAloud,
    onStep: step,
    onEnter: () => {
      if (!hasTypedRef.current && isJustShown()) return
      goOn()
    },
    hasHiddenWords: () => mode !== 'copy',
  })

  // The letters that have led here from the page to read.
  useEffect(() => {
    const keys = takeKeys()
    if (keys.length > 0) hasTypedRef.current = true
    keys.forEach((key) => typer.type(key))
  }, [typer, hasTypedRef])

  const renderNote = (line: number) => {
    const isLast = line === indexes.length - 1
    const end = getPartEnd(line)
    if (!end) return <GoOnKey text={isLast ? (nextText ?? t('sentence.showResult')) : t('sentence.nextLine')} />
    return (
      <>
        <span className="shrink-0 font-medium text-success">{t('article.partDone', { number: end.number })}</span>
        <span className="truncate">{`${end.wpm} WPM${t('common.comma')}${end.accuracy}%`}</span>
        {end.words.length > 0 && (
          <span className="truncate">
            {t('article.stuck')}{' '}
            <strong lang={language} translate="no" className="font-mono font-semibold text-foreground">
              {end.words.join(', ')}
            </strong>
          </span>
        )}
        <GoOnKey text={(isLast && nextText) || t('article.nextPart')} />
      </>
    )
  }

  return (
    <>
      <div className="relative w-full flex-1">
        <ArticleFlow
          typer={typer}
          article={article}
          indexes={indexes}
          current={current}
          typed={typed}
          results={results}
          mode={mode}
          isTranslationShown={isTranslationShown}
          isWhole={label === undefined}
          isPaused={isAway}
          renderNote={renderNote}
          onChoose={goTo}
        />
        {isAway && <AwayButton onClick={comeBack} />}
      </div>
      <div className="flex w-full shrink-0 flex-col items-center gap-4 pt-3 pb-5">
        {(language === 'ko' || language === 'ru') && <NextKeyKeyboard typer={typer} language={language} />}
        <ArticleDots
          article={article}
          indexes={partIndexes}
          current={indexes[current]}
          results={results}
          typer={typer}
          label={label ?? (part && t(article.text ? 'study.sectionOf' : 'article.partOf', part))}
        />
        <TotalsRow results={partResults} typer={typer} getKey={(line) => `${article.lines[indexes[line]].id}`} />
      </div>
    </>
  )
}
