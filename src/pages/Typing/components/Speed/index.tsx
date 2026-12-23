import { TypingContext } from '../../store'
import InfoBox from './InfoBox'
import { formatDuration } from '@/utils'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

export default function Speed() {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const { correctCount, wrongCount } = state.chapterData

  return (
    // The space below keeps the names of the footer icons off the numbers.
    <div className="flex items-baseline justify-center gap-6 pb-5 md:gap-10">
      <InfoBox info={formatDuration(state.timerData.time)} description={t('speed.time')} />
      <InfoBox info={`${correctCount + wrongCount}`} description={t('speed.input')} />
      <InfoBox info={state.timerData.wpm + ''} description="WPM" />
      <InfoBox info={`${correctCount}`} description={t('speed.correct')} />
      <InfoBox info={`${state.timerData.accuracy}%`} description={t('result.accuracy')} />
    </div>
  )
}
