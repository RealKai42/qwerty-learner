import Progress from '../components/Progress'
import InfoBox from '../components/Speed/InfoBox'
import { TypingContext } from '../store'
import { formatDuration } from '@/utils'
import type { ReactNode } from 'react'
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'

/** How the chapter is going, as under the word on a computer. A low screen only has room for the bar. `tip` takes the place of the numbers. */
export default function ChapterNumbers({ tip }: { tip: ReactNode }) {
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isTyping, timerData } = useContext(TypingContext)!.state
  return (
    <div className="relative shrink-0 pb-2 pt-2">
      <Progress className={`mx-auto mb-1.5 ${isTyping ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`flex justify-center gap-6 [@media(max-height:600px)]:hidden ${tip ? 'invisible' : ''}`}>
        <InfoBox info={formatDuration(timerData.time)} description={t('speed.time')} />
        <InfoBox info={`${timerData.wpm}`} description="WPM" />
        <InfoBox info={`${timerData.accuracy}%`} description={t('result.accuracy')} />
      </div>
      <div role="status" className="absolute inset-x-0 bottom-1 flex justify-center px-5 text-sm text-gray-500 dark:text-gray-400">
        {tip && <div className="bg-white py-1 [text-wrap:balance] dark:bg-gray-900">{tip}</div>}
      </div>
    </div>
  )
}
