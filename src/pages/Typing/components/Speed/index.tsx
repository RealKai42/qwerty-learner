import { TypingContext } from '../../store'
import InfoBox from './InfoBox'
import { formatDuration } from '@/utils'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

export default function Speed() {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!

  return (
    <div className="flex items-baseline justify-center gap-10 pb-2">
      <InfoBox info={formatDuration(state.timerData.time)} description={t('speed.time')} />
      <InfoBox info={state.timerData.wpm + ''} description="WPM" />
      <InfoBox info={`${state.timerData.accuracy}%`} description={t('result.accuracy')} />
    </div>
  )
}
