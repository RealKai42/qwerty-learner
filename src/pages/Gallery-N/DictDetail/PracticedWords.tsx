import type { Dictionary } from '@/typings'
import { db } from '@/utils/db'
import { readPracticedWords } from '@/utils/review'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useSWR from 'swr'

/** Below this share, the number says nothing about how much of the dictionary is new. */
const MIN_SHARE = 0.05
/** While the dialog opens, the chapters below may still move. In milliseconds. */
const SETTLE_TIME = 300

/** How many words of the dictionary the user has typed before, in this one or in another. */
export default function PracticedWords({ dictionary: { url, length, language } }: { dictionary: Dictionary }) {
  const { t } = useTranslation()
  const { data: words, error } = useSWR(url, wordListFetcher)
  const [practiced, setPracticed] = useState<ReadonlySet<string>>()
  const [hasManyRecords, setHasManyRecords] = useState(false)
  const openedAtRef = useRef(performance.now())
  const hasRoomRef = useRef(false)

  useEffect(() => {
    let isStale = false
    // Many records take seconds to read, but not to count.
    db.wordRecords
      .count()
      .then((count) => {
        if (!isStale) setHasManyRecords(count >= length * MIN_SHARE)
      })
      .catch(() => undefined)
    readPracticedWords(language)
      .then((result) => {
        if (!isStale) setPracticed(result)
      })
      // The dictionary can be practiced without this line.
      .catch((error) => console.error('Failed to read the practiced words:', error))
    return () => {
      isStale = true
    }
  }, [language, length])

  const isLoading = !error && (practiced ? !words && practiced.size >= length * MIN_SHARE : hasManyRecords)
  const done = (practiced && words?.filter(({ name }) => practiced.has(name)).length) ?? 0
  if (isLoading || !words || done === 0 || done < words.length * MIN_SHARE) {
    // The user may be about to click a chapter, so it stays where it is, also when there is nothing to say in the end.
    hasRoomRef.current = isLoading || (hasRoomRef.current && performance.now() - openedAtRef.current > SETTLE_TIME)
    return hasRoomRef.current ? <div className="mt-3 h-5 phone:h-8" /> : null
  }
  const rest = words.length - done

  return (
    <div
      data-testid="practiced-words"
      className="mt-3 flex h-5 items-center gap-3 text-sm text-gray-700 phone:h-8 phone:flex-col-reverse phone:items-stretch phone:gap-1.5 dark:text-gray-200"
    >
      <span className="h-1.5 w-40 shrink overflow-hidden rounded-full bg-gray-200 phone:w-full dark:bg-gray-700" aria-hidden>
        <span className="block h-full rounded-full bg-indigo-500 dark:bg-indigo-400" style={{ width: `${(done / words.length) * 100}%` }} />
      </span>
      <span className="shrink-0 tabular-nums phone:text-[13px]">
        {rest > 0 ? t('gallery.practicedWords', { done, rest }) : t('gallery.allPracticed')}
      </span>
    </div>
  )
}
