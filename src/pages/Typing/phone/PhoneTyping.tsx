import SaveFailureNotice from '../components/SaveFailureNotice'
import { useCorrectAccent } from '../hooks/useCorrectAccent'
import { PracticeStatusContext } from '../store'
import PhoneHeader from './PhoneHeader'
import { AllKnownOnPhone, LoadFailed, NeedsComputer } from './PhoneNotice'
import PhoneResults from './PhoneResults'
import PhonePractice from './index'
import PhoneFrame from '@/components/phone/PhoneFrame'
import PhoneWaiting from '@/components/phone/PhoneWaiting'
import { usePhonePractice } from '@/components/phone/usePhonePractice'
import { currentDictInfoAtom } from '@/store'
import { useAtomValue } from 'jotai'
import { useContext } from 'react'

/** The languages whose letters are not on the keys. */
const NOT_ON_KEYS = ['zh', 'ja', 'kk']

type PhoneTypingProps = {
  isLoading: boolean
  hasFailed: boolean
  onRetry: () => void
  /** The number of words of the chapter, when the user knows all of them. */
  allKnownCount: number | undefined
  resumedIndex: number | undefined
}

/** The practice page of a phone. */
export default function PhoneTyping({ isLoading, hasFailed, onRetry, allKnownCount, resumedIndex }: PhoneTypingProps) {
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isFinished } = useContext(PracticeStatusContext)!
  const { language } = useAtomValue(currentDictInfoAtom)
  useCorrectAccent()

  usePhonePractice()

  const notice = NOT_ON_KEYS.includes(language) ? (
    <NeedsComputer />
  ) : allKnownCount !== undefined ? (
    <AllKnownOnPhone total={allKnownCount} />
  ) : isLoading && hasFailed ? (
    <LoadFailed onRetry={onRetry} />
  ) : isLoading ? (
    <PhoneWaiting />
  ) : null

  return (
    <PhoneFrame isUpright={!isFinished && !notice}>
      <SaveFailureNotice />
      {notice ? (
        <>
          <PhoneHeader />
          {notice}
        </>
      ) : isFinished ? (
        <PhoneResults />
      ) : (
        <PhonePractice resumedIndex={resumedIndex} />
      )}
    </PhoneFrame>
  )
}
