import SaveFailureNotice from '../components/SaveFailureNotice'
import { useCorrectAccent } from '../hooks/useCorrectAccent'
import { PracticeStatusContext } from '../store'
import PhoneHeader from './PhoneHeader'
import { AllKnownOnPhone, LoadFailed, NeedsComputer } from './PhoneNotice'
import PhoneResults from './PhoneResults'
import { mixWithMusic } from './allowSound'
import PhonePractice from './index'
import PhoneFrame from '@/components/phone/PhoneFrame'
import { currentDictInfoAtom } from '@/store'
import { hasStartedOnPhoneAtom } from '@/store/phoneAtom'
import { useAtomValue, useSetAtom } from 'jotai'
import { useContext, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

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
  const { t } = useTranslation()
  // eslint-disable-next-line  @typescript-eslint/no-non-null-assertion
  const { isFinished } = useContext(PracticeStatusContext)!
  const { language } = useAtomValue(currentDictInfoAtom)
  const setHasStarted = useSetAtom(hasStartedOnPhoneAtom)
  useCorrectAccent()

  useEffect(() => {
    setHasStarted(true)
    mixWithMusic()
    // Some browsers keep the records longer then. It is not a promise.
    navigator.storage?.persist?.().catch(() => undefined)
  }, [setHasStarted])

  const notice = NOT_ON_KEYS.includes(language) ? (
    <NeedsComputer />
  ) : allKnownCount !== undefined ? (
    <AllKnownOnPhone total={allKnownCount} />
  ) : isLoading && hasFailed ? (
    <LoadFailed onRetry={onRetry} />
  ) : isLoading ? (
    <div className="flex flex-1 animate-[fadeIn_0.2s_0.3s_both] items-center justify-center text-[15px] text-gray-500" role="status">
      {t('wordList.loading')}
    </div>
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
