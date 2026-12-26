import Receipt from '../Receipt'
import { RunningDays, useStoryArt } from '../Story'
import { isSpecialAmount } from '../amounts'
import styles from '../index.module.css'
import type { PracticeStats } from '../rules'
import type { Donation } from '../useDonation'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** Above the label of the light. How high it stands depends on the town, and the strip has just the room for it and its window. */
const LABEL_TOP = 12

type PhoneStoryProps = {
  donation: Donation
  stats: PracticeStats
  /** The introduction has given the reasons. */
  isShort: boolean
}

/** The town over the words. On a small phone, it is the first one to give way. */
export default function PhoneStory({ donation, stats, isShort }: PhoneStoryProps) {
  const { amount, hasName, town } = donation
  const reason = isShort ? undefined : donation.reason
  const { art, strip, top } = useStoryArt({ hasName, reason, stats, town, isSpecial: isSpecialAmount(amount), isWide: false })
  const artRef = useRef<HTMLDivElement>(null)
  const [labelTop, setLabelTop] = useState<number>()
  const measure = () => {
    const area = artRef.current
    const label = area?.isConnected && area.querySelector('.label')
    if (label) setLabelTop(label.getBoundingClientRect().top - area.getBoundingClientRect().top)
  }
  // Another amount can move the town, which must not be seen. When the sheet opens, it is not in the page yet at that time.
  useLayoutEffect(measure, [art])
  useEffect(measure, [art])

  return (
    <div className={`${styles.reason} relative min-h-[5rem] shrink-[1000] overflow-hidden low:hidden`} style={{ flexBasis: strip }}>
      <div
        ref={artRef}
        aria-hidden
        className="absolute inset-x-0 h-[644px] [&>svg]:h-full [&>svg]:w-full"
        style={{ top: labelTop === undefined ? top : LABEL_TOP - labelTop }}
        dangerouslySetInnerHTML={{ __html: art }}
      />
      {reason === 'receipt' && (
        <div className="relative pr-8">
          <Receipt words={stats.words} />
        </div>
      )}
      {reason === 'server' && <RunningDays className="absolute bottom-3 left-gutter" />}
    </div>
  )
}
