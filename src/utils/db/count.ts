import { db } from '.'
import { sentenceDB } from './sentences'

/** How many words and sentences were practiced in this browser. */
export async function countRecords(): Promise<number> {
  const [words, sentences] = await Promise.all([
    db.wordRecords.count(),
    // The words still count when the database of the sentences can't be opened.
    sentenceDB.records.count().catch(() => 0),
  ])
  return words + sentences
}
