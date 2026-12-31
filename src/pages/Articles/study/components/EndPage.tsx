import { MAX_AT_ONCE, getResult, getUnlearned } from '../study'
import type { Study } from '../useStudy'
import { MIN_TIME } from './ResultPage'
import { MainButton, OtherButton } from './StudyButtons'
import StudyEnd from './StudyEnd'
import { useIsJustShown } from '@/hooks/useIsJustShown'
import { useEnter } from '@/pages/Memorize/useEnter'
import { useTranslation } from 'react-i18next'

/** More words than these would be a list, which is in the review anyway. */
const MAX_NAMES = 8

/** The article is read to its end. */
export default function EndPage({ page, onLeave }: { page: Study; onLeave: () => void }) {
  const { t } = useTranslation()
  const { study, article } = page
  const isJustShown = useIsJustShown(MIN_TIME)
  const later = (action: () => void) => () => {
    if (!isJustShown()) action()
  }
  useEnter(later(onLeave))

  const missed = study.words.filter(({ name }) => getResult(study, name) === 'missed')
  const rest = getUnlearned(study)
  const learnedCount = study.words.length - rest.length
  const again = rest.length > 0 ? rest : study.words
  return (
    <StudyEnd
      title={t('study.end.title')}
      buttons={
        <>
          <MainButton onClick={later(onLeave)}>{t('article.back')}</MainButton>
          <OtherButton onClick={later(page.readAgain)}>{t('study.end.readAgain')}</OtherButton>
          {again.length > 0 && (
            <OtherButton onClick={later(() => page.learnAgain(again))}>
              {rest.length === 0
                ? t('study.end.wordsAgain')
                : rest.length > MAX_AT_ONCE
                  ? t('study.end.firstWords', { total: rest.length, count: MAX_AT_ONCE })
                  : t('study.end.restWords', { count: rest.length })}
            </OtherButton>
          )}
        </>
      }
    >
      <p translate="no" className="mt-1 text-[15px] wrap-break-word text-muted-foreground">
        {article.text.name}
      </p>
      <p className="mt-4 text-[15px] leading-relaxed text-secondary-foreground tabular-nums">
        {t('common.wordCount', { total: article.text.wordCount.toLocaleString() })}
        {learnedCount > 0 && `${t('common.comma')}${t('study.end.learned', { count: learnedCount })}`}
      </p>
      {missed.length > 0 && (
        <p className="mt-1 text-[15px] leading-relaxed text-secondary-foreground">
          {t('study.end.missed')}{' '}
          <span lang="en" translate="no" className="font-mono text-foreground">
            {missed
              .slice(0, MAX_NAMES)
              .map(({ name }) => name)
              .join(', ')}
          </span>
          {missed.length > MAX_NAMES && ` ${t('study.end.more', { count: missed.length })}`}
        </p>
      )}
    </StudyEnd>
  )
}
