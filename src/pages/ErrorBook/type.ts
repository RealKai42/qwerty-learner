import type { WordRecord } from '@/utils/db/record'

export type groupedWordRecords = {
  word: string
  dict: string
  records: WordRecord[]
  wrongCount: number
  /** It was right again on several days since the last mistake, and goes behind the other words. */
  isRemembered: boolean
}
