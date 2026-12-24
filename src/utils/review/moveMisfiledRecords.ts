import { resetSchedule } from '.'
import { CHAPTER_LENGTH } from '@/constants'
import { idDictionaryMap } from '@/resources/dictionary'
import { DAILY_REVIEW_ID, ERROR_BOOK_ID, WORD_BOOK_ID } from '@/store/wordBookAtom'
import { db } from '@/utils/db'
import type { IWordRecord } from '@/utils/db/record'
import { getCurrentName } from '@/utils/renamedWords'
import { wordListFetcher } from '@/utils/wordListFetcher'

/**
 * The first version of the daily review filed a mistake under the review instead of the dictionary, when the user
 * started the review in the middle of a word. The word came from the dictionary that was practiced just before.
 * A record stays as it is when that dictionary does not have the word.
 */
export async function moveMisfiledRecords() {
  const misfiled = (await db.wordRecords.where('dict').anyOf(DAILY_REVIEW_ID, WORD_BOOK_ID, ERROR_BOOK_ID).toArray()) as (IWordRecord & {
    id: number
  })[]
  let movedCount = 0

  for (const { id, word } of misfiled) {
    const before = await db.wordRecords
      .where(':id')
      .below(id)
      .reverse()
      .filter(({ dict }) => dict in idDictionaryMap)
      .first()
    if (!before) continue

    const { url, sections } = idDictionaryMap[before.dict]
    const currentName = getCurrentName(before.dict, word)
    const index = (await wordListFetcher(url)).findIndex(({ name }) => name === currentName)
    if (index === -1) continue

    const chapter = sections ? sections.findIndex(({ start, end }) => index >= start && index < end) : Math.floor(index / CHAPTER_LENGTH)
    movedCount += await db.wordRecords.update(id, { dict: before.dict, chapter })
  }

  // The words had no language until now, so the schedule left them out.
  if (movedCount > 0) resetSchedule()
}
