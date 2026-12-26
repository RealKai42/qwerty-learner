import { SentenceTyper } from '../../Sentence/SentenceTyper'
import AwayButton from '../../Sentence/components/AwayButton'
import TotalsRow from '../../Sentence/components/TotalsRow'
import { usePracticeKeys } from '../../Sentence/usePracticeKeys'
import type { ArticlePracticeProps } from '../useArticlePractice'
import { useArticlePractice } from '../useArticlePractice'
import ArticleDots from './ArticleDots'
import ArticleFlow, { GoOnKey } from './ArticleFlow'
import { articleConfigAtom } from '@/store/articleAtom'
import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Two quick presses of Enter open the article. The second one must not leave out a sentence. In milliseconds. */
const MIN_TIME_TO_SKIP = 500

/** Types an article, or some sentences of it. Another round or way to type needs a new key. */
export default function ArticlePractice(props: ArticlePracticeProps) {
  const { article, indexes, mode, results, label, readAloud } = props
  const { t } = useTranslation()
  const { isTranslationShown } = useAtomValue(articleConfigAtom)
  const [shownAt] = useState(() => performance.now())
  const practice = useArticlePractice(props, (lines, getSettings, events) => new SentenceTyper(lines, getSettings, events))
  const { typer, current, typed, goTo, step, goOn, part, partIndexes, partResults, getPartEnd } = practice

  const { isAway, comeBack, hasTypedRef } = usePracticeKeys({
    typer,
    readAloud,
    onStep: step,
    onEnter: () => {
      if (!hasTypedRef.current && performance.now() - shownAt < MIN_TIME_TO_SKIP) return
      goOn()
    },
    hasHiddenWords: () => mode !== 'copy',
  })

  const renderNote = (line: number) => {
    const end = getPartEnd(line)
    if (!end) return <GoOnKey text={t(line === indexes.length - 1 ? 'sentence.showResult' : 'sentence.nextLine')} />
    return (
      <>
        <span className="shrink-0 font-medium text-green-700 dark:text-green-400">{t('article.partDone', { number: end.number })}</span>
        <span className="truncate">{`${end.wpm} WPM · ${end.accuracy}%`}</span>
        {end.words.length > 0 && (
          <span className="truncate">
            {t('article.stuck')}{' '}
            <strong lang="en" translate="no" className="font-mono font-semibold text-gray-900 dark:text-gray-100">
              {end.words.join(', ')}
            </strong>
          </span>
        )}
        <GoOnKey text={t('article.nextPart')} />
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
      <div className="flex w-full shrink-0 flex-col items-center gap-4 pb-5 pt-3">
        <ArticleDots
          article={article}
          indexes={partIndexes}
          current={indexes[current]}
          results={results}
          typer={typer}
          label={label ?? (part ? t('article.partOf', part) : t(`sentence.parts.single.${mode}`))}
        />
        <TotalsRow results={partResults} typer={typer} getKey={(line) => `${article.lines[indexes[line]].id}`} />
      </div>
    </>
  )
}
