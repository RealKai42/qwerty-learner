import type { Dictionary } from '@/typings'
import { readPracticedWords } from '@/utils/review'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import useSWR from 'swr'

/** Below this share, the number says nothing about how much of the dictionary is new. */
const MIN_SHARE = 0.05

/** How many words of the dictionary the user has typed before, in this one or in another. */
export default function PracticedWords({ dictionary: { url, length, language } }: { dictionary: Dictionary }) {
  const { t } = useTranslation()
  const { data: words, error } = useSWR(url, wordListFetcher)
  const [practiced, setPracticed] = useState<ReadonlySet<string>>()

  useEffect(() => {
    let isStale = false
    readPracticedWords(language)
      .then((result) => {
        if (!isStale) setPracticed(result)
      })
      // The dictionary can be practiced without this line.
      .catch((error) => console.error('Failed to read the practiced words:', error))
    return () => {
      isStale = true
    }
  }, [language])

  if (error || !practiced || practiced.size < length * MIN_SHARE) return null
  // The line keeps its place until the words are there, so that the chapters below do not jump.
  if (!words) return <div className="mt-3 h-5" />

  const done = words.filter(({ name }) => practiced.has(name)).length
  const rest = words.length - done
  if (words.length === 0 || done < words.length * MIN_SHARE) return null

  return (
    <div data-testid="practiced-words" className="mt-3 flex h-5 items-center gap-3 text-sm text-gray-700 dark:text-gray-200">
      <span className="h-1.5 w-40 shrink overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden>
        <span className="block h-full rounded-full bg-indigo-500 dark:bg-indigo-400" style={{ width: `${(done / words.length) * 100}%` }} />
      </span>
      <span className="shrink-0 tabular-nums">{rest > 0 ? t('gallery.practicedWords', { done, rest }) : t('gallery.allPracticed')}</span>
    </div>
  )
}
