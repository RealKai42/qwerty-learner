import Receipt from '../Receipt'
import { RunningDays, useStoryArt } from '../Story'
import { isSpecialAmount } from '../amounts'
import styles from '../index.module.css'
import type { PracticeStats } from '../rules'
import type { Donation } from '../useDonation'

/** The label of the light stands above the edge of the strip otherwise. */
const LABEL_ROOM = 24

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
  return (
    <div className={`${styles.reason} relative min-h-[5rem] shrink-[1000] overflow-hidden low:hidden`} style={{ flexBasis: strip }}>
      <div
        aria-hidden
        className="absolute inset-x-0 h-[644px] [&>svg]:h-full [&>svg]:w-full"
        style={{ top: top + (reason === 'light' ? LABEL_ROOM : 0) }}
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
