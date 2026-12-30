import { loadPracticeWords } from '@/pages/ErrorBook/loadPracticeWords'
import type { UserInputLog } from '@/pages/Typing/store/type'
import type { PracticeWord } from '@/store/wordBookAtom'
import type { LanguageType, WordWithIndex } from '@/typings'
import { isKnownWord } from '@/utils/db/known-words'
import { loadReviews } from '@/utils/memorize'
import { addMissingWords, readDueWords } from '@/utils/review'
import { isSlowRecall } from '@/utils/review/slowRecall'

/** How many words come after a chapter. */
export const CHAPTER_REVIEW_LENGTH = 10
/** How many of them the user has just missed in the chapter, or remembered late. */
const MAX_MISSED = 5

/** The words from earlier for the end of a chapter. Throws when a dictionary can't be loaded. */
export async function loadEarlierWords(language: LanguageType, chapterWords: readonly WordWithIndex[]): Promise<PracticeWord[]> {
  const chapterNames = new Set(chapterWords.map(({ name }) => name))
  // English words are due as on the cards.
  if (language === 'en') return loadReviews(CHAPTER_REVIEW_LENGTH, chapterNames)

  const due = (await readDueWords(language)).filter(({ word }) => !chapterNames.has(word))
  const words: PracticeWord[] = []
  const gone: string[] = []
  for (let i = 0; i < due.length && words.length < CHAPTER_REVIEW_LENGTH; i += CHAPTER_REVIEW_LENGTH) {
    const group = due.slice(i, i + CHAPTER_REVIEW_LENGTH)
    const loaded = await loadPracticeWords(group)
    const names = new Set(loaded.map(({ name }) => name))
    gone.push(...group.filter(({ word }) => !names.has(word)).map(({ word }) => word))
    words.push(...loaded)
  }
  if (gone.length > 0) addMissingWords(language, gone)
  return words.slice(0, CHAPTER_REVIEW_LENGTH)
}

type FinishedChapter = {
  words: readonly WordWithIndex[]
  userInputLogs: readonly UserInputLog[]
  dict: Pick<PracticeWord, 'dict' | 'language' | 'languageCategory'>
}

/** First what the user has missed in the chapter, or remembered late, in the order of the chapter, and then the words from earlier. */
export function chooseReviewWords({ words, userInputLogs, dict }: FinishedChapter, earlier: readonly PracticeWord[]) {
  const times = userInputLogs.flatMap(({ thinkingTime }) => thinkingTime ?? [])
  const isMissed = ({ wrongCount, isPeeked }: UserInputLog) => wrongCount > 0 || !!isPeeked
  const missed = userInputLogs
    .filter((log) => (isMissed(log) || isSlowRecall(log.thinkingTime, times)) && words[log.index])
    .filter(({ index }) => !isKnownWord(words[index], dict.language))
    // The late ones without a mistake come last.
    .sort((a, b) => Number(isMissed(b)) - Number(isMissed(a)) || b.wrongCount - a.wrongCount)
    .slice(0, MAX_MISSED)
    .sort((a, b) => a.index - b.index)
    .map(({ index }): PracticeWord => ({ ...words[index], ...dict }))
  const rest = earlier.filter((word) => !isKnownWord(word, dict.language)).slice(0, CHAPTER_REVIEW_LENGTH - missed.length)
  return { words: [...missed, ...rest].map((word, index) => ({ ...word, index })), earlierCount: rest.length }
}

/** English words come back by the cards, which take one wrong key as a slip of the finger. For the other languages, it is a mistake. */
export const isRecalled = ({ wrongCount, isPeeked }: UserInputLog, language: LanguageType) =>
  !isPeeked && wrongCount <= (language === 'en' ? 1 : 0)
