import { db } from '.'
import { checkChapterPlaces } from '@/store/chapterPlaces'

/** A database that never answers must not keep the places away. In milliseconds. */
const MAX_WAIT = 3000

/** Drops the places in chapters that were finished after the user had left them, by an older version or in a backup. */
export function dropFinishedChapterPlaces() {
  return checkChapterPlaces((chapters) =>
    Promise.race([
      db.chapterRecords
        .where('[dict+chapter]')
        .anyOf(chapters.map(({ dictId, chapter }) => [dictId, chapter]))
        .toArray()
        .then((records) =>
          records.flatMap(({ dict, chapter, timeStamp }) =>
            chapter === null ? [] : [{ dictId: dict, chapter, finishedAt: timeStamp * 1000 }],
          ),
        ),
      new Promise<never[]>((resolve) => {
        window.setTimeout(() => resolve([]), MAX_WAIT)
      }),
    ]),
  ).catch((error) => console.error('检查章节位置时出错：', error))
}
