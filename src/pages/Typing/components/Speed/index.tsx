import { TypingContext } from '../../store'
import InfoBox from './InfoBox'
import { useContext } from 'react'

export default function Speed() {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { state } = useContext(TypingContext)!
  const seconds = state.timerData.time % 60
  const minutes = Math.floor(state.timerData.time / 60)
  const secondsString = seconds < 10 ? '0' + seconds : seconds + ''
  const minutesString = minutes < 10 ? '0' + minutes : minutes + ''

  return (
    <div className="flex items-baseline justify-center gap-10 pb-2">
      <InfoBox info={`${minutesString}:${secondsString}`} description="时间" />
      <InfoBox info={state.timerData.wpm + ''} description="WPM" />
      <InfoBox info={`${state.timerData.accuracy}%`} description="正确率" />
    </div>
  )
}
