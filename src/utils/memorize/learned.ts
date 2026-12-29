import type { StudiedWord } from './plan'

/** A word that the user was asked for, and the day that it comes back. */
export type LearnedWord = Pick<StudiedWord, 'word' | 'dict' | 'otherDicts'> & {
  /** In how many days it comes back. 0 when it is due, also from before today. */
  days: number
}

/** The words that were asked, the ones first that come back first, and of one day the ones that were asked last. */
export function listLearned(studied: readonly StudiedWord[], today: number): LearnedWord[] {
  return studied
    .flatMap(({ word, dict, otherDicts, state, today: last }) => {
      if (!state) return []
      // One that was forgotten today comes again today, until it is remembered.
      const days = last && !last.isRecalled ? 0 : Math.max(0, state.dueDay - today)
      return [{ learned: { word, dict, otherDicts, days }, lastDay: state.lastDay }]
    })
    .sort((a, b) => a.learned.days - b.learned.days || b.lastDay - a.lastDay)
    .map(({ learned }) => learned)
}

/** The rows with this text in the word or in its meaning. The word itself comes first, then the ones that begin with the text. */
export function searchLearned<T extends { word: string; meaning: string }>(rows: readonly T[], query: string): readonly T[] {
  const text = query.trim().toLowerCase()
  if (!text) return rows
  const ranks: T[][] = [[], [], [], []]
  for (const row of rows) {
    const word = row.word.toLowerCase()
    const place = word.indexOf(text)
    if (word === text) ranks[0].push(row)
    else if (place === 0) ranks[1].push(row)
    else if (place > 0) ranks[2].push(row)
    else if (row.meaning.toLowerCase().includes(text)) ranks[3].push(row)
  }
  return ranks.flat()
}
