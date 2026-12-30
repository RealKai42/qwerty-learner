import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import type { Word } from '@/typings'
import { useAreKnownWordsReady } from '@/utils/db/known-words'
import { readLearned } from '@/utils/memorize'
import type { LearnedWord } from '@/utils/memorize/learned'
import { nextTask } from '@/utils/nextTask'
import { toDay } from '@/utils/review/schedule'
import { useCallback, useEffect, useMemo, useState } from 'react'

export type LearnedRow = LearnedWord & {
  /** Only with its name, while the dictionary loads and without a connection. */
  details: Word
  meaning: string
}

type Loaded = { today: number; words: LearnedWord[] }
/** `null` for a word that its dictionary no longer has. */
type Details = ReadonlyMap<string, Word | null>

/** The words that were asked, with their meanings as soon as each dictionary is there. `null` when the records can't be read. */
export function useLearnedWords() {
  const isReady = useAreKnownWordsReady()
  const [loaded, setLoaded] = useState<Loaded | null>()
  const [details, setDetails] = useState<Details>(new Map())

  const load = useCallback(async () => {
    try {
      const learned = await readLearned()
      await nextTask()
      setLoaded(learned)
    } catch (error) {
      console.error('Failed to read the learned words:', error)
      setLoaded(null)
    }
  }, [])

  useEffect(() => {
    if (!isReady) return
    load()
    // The user can have gone on with the cards in another tab, or on another day.
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [isReady, load])

  // A page that stays on show past midnight.
  const today = loaded?.today
  useEffect(() => {
    if (today === undefined) return
    const timer = window.setInterval(() => toDay(new Date()) !== today && load(), 60_000)
    return () => window.clearInterval(timer)
  }, [today, load])

  const words = loaded?.words
  useEffect(() => {
    if (!words) return
    let isStale = false
    const byDict = new Map<string, LearnedWord[]>()
    for (const word of words) {
      const group = byDict.get(word.dict)
      if (group) group.push(word)
      else byDict.set(word.dict, [word])
    }
    byDict.forEach(async (group, dict) => {
      try {
        const found = new Map((await loadPracticeWords(group)).map((word) => [word.name, word]))
        await nextTask()
        if (!isStale)
          setDetails((old) => new Map([...Array.from(old), ...group.map(({ word }) => [word, found.get(word) ?? null] as const)]))
      } catch (error) {
        console.error(`Failed to load the words of ${dict}:`, error)
      }
    })
    return () => {
      isStale = true
    }
  }, [words])

  const rows = useMemo(
    () =>
      words?.flatMap((learned): LearnedRow[] => {
        const found = details.get(learned.word)
        if (found === null) return []
        const word = found ?? { name: learned.word, trans: [], usphone: '', ukphone: '' }
        return [{ ...learned, details: word, meaning: word.trans.join('；') }]
      }),
    [words, details],
  )
  return loaded === null ? null : rows
}
