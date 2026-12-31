import { hasDictionary } from '../dictionary'
import { countLearnable, getResult, hasNext } from '../study'
import type { Study } from '../useStudy'
import { MainButton, OtherButton } from './StudyButtons'
import StudyEnd from './StudyEnd'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { useEnter } from '@/pages/Memorize/useEnter'
import { useTranslation } from 'react-i18next'

/** The last letter and Enter can come close together. In milliseconds. */
export const MIN_TIME = 400

/** After the words of a section, with those that were not remembered. */
export default function ResultPage({ page }: { page: Study }) {
  const { t } = useTranslation()
  const { study, article, getInfo } = page
  const words = study.extra
    ? study.words.filter(({ name }) => study.extra?.includes(name))
    : study.words.filter(({ name }) => page.unitOf.get(name) === study.unit)
  const savedCount = hasDictionary(study.dict) ? words.filter(({ name }) => page.rows?.has(name)).length : 0
  const missed = words.filter(({ name }) => getResult(study, name) === 'missed')
  const isJustShown = useIsJustShown(MIN_TIME)
  const goOn = () => {
    if (!isJustShown()) page.leaveResult()
  }
  useEnter(goOn)

  const hasSections = study.starts.length > 1
  const nextCount = countLearnable(study, article.lines)
  const text = study.isPaused
    ? t('study.result.goOnReading')
    : study.extra
      ? !hasNext(study, article.lines)
        ? t('study.result.done')
        : nextCount > 0
          ? t('study.result.nextWords', { count: nextCount })
          : t('study.result.nextSection')
      : hasSections
        ? t('study.readSection', { number: study.unit + 1 })
        : t('study.result.read')
  const title = study.isPaused
    ? t('study.result.titleLooked')
    : hasSections && !study.extra
      ? t('study.result.titleSection', { number: study.unit + 1 })
      : t('study.result.title')
  const detail =
    missed.length === 0
      ? t('study.result.allRight', { count: words.length })
      : t('study.result.some', { total: words.length, right: words.length - missed.length, count: missed.length })

  return (
    <StudyEnd
      title={title}
      buttons={
        <>
          <MainButton onClick={goOn}>{text}</MainButton>
          <OtherButton onClick={() => !isJustShown() && page.repeatWords()}>{t('study.result.again')}</OtherButton>
        </>
      }
    >
      <p className="mt-2 text-[15px] leading-relaxed text-secondary-foreground tabular-nums">
        {detail}
        {savedCount > 0 && t('study.result.tomorrow', { count: savedCount })}
      </p>
      {missed.length > 0 && (
        <ul className="mt-5 divide-y divide-border border-y border-border">
          {missed.map(({ name }) => (
            <li key={name} className="flex items-baseline gap-4 py-2 text-[15px]">
              <span lang="en" translate="no" className="w-40 shrink-0 font-mono wrap-anywhere text-foreground phone:w-32">
                {name}
              </span>
              <span className="line-clamp-2 min-w-0 flex-1 text-secondary-foreground">{getInfo(name).trans.join('；')}</span>
            </li>
          ))}
        </ul>
      )}
    </StudyEnd>
  )
}
