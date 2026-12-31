import atomForConfig from './atomForConfig'
import type { TextView } from '@/utils/db/study'

/** The words above this level are new for the user. As in `WordEntry`, from junior high school to IELTS. */
export const STUDY_LEVELS = [0, 1, 2, 3, 4] as const

export const studyConfigAtom = atomForConfig('studyConfig', {
  level: 2,
  /** Words that the user has taken out of an article. No other article offers them again. */
  known: [] as string[],
  /** What the user did with the last article: went on without its words, and how its text was open. Null at the start. */
  isWithoutWords: null as boolean | null,
  view: null as TextView | null,
})
