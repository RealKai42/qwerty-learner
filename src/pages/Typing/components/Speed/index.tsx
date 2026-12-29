import { TypingContext, getAccuracy } from '../../store'
import InfoBox from './InfoBox'
import { loopWordConfigAtom } from '@/store'
import { formatDuration } from '@/utils'
import { useAtomValue } from 'jotai'
import { useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export default function Speed() {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const { correctCount, wrongCount, words } = state.chapterData
  const { times } = useAtomValue(loopWordConfigAtom)
  const widestCount = useMemo(() => {
    const letterCount = words.reduce((total, { name }) => total + name.length, 0)
    // With some room for mistakes. An endless loop has no end to count to.
    return '0'.repeat(Math.max(3, `${Math.ceil(letterCount * (times > 100 ? 1 : times) * 1.2)}`.length))
  }, [words, times])

  return (
    // The space below keeps the names of the footer icons off the numbers.
    <div data-below-word className="flex items-baseline justify-center gap-4 pb-5 md:gap-8">
      <InfoBox info={formatDuration(state.timerData.time)} description={t('speed.time')} widest="00:00" />
      <InfoBox info={`${correctCount + wrongCount}`} description={t('speed.input')} widest={widestCount} />
      <InfoBox info={state.timerData.wpm + ''} description="WPM" widest="000" />
      <InfoBox info={`${correctCount}`} description={t('speed.correct')} widest={widestCount} />
      <InfoBox info={`${getAccuracy(state.chapterData)}%`} description={t('result.accuracy')} widest="100%" />
    </div>
  )
}
