import { useIsSkippingKnown } from './useIsSkippingKnown'
import { CHAPTER_LENGTH } from '@/constants'
import { currentChapterAtom, currentDictInfoAtom, reviewModeInfoAtom } from '@/store'
import { OTHER_TAB_DELAY, isOtherTabOpeningChapter } from '@/store/otherTab'
import { isPracticeListId, wordBookPracticeAtom } from '@/store/wordBookAtom'
import type { Word, WordWithIndex } from '@/typings/index'
import { isCustomDictId } from '@/utils/db/custom-dict-db'
import { isKnownWord, useAreKnownWordsReady } from '@/utils/db/known-words'
import { toTransList, wordListFetcher } from '@/utils/wordListFetcher'
import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useMemo, useRef } from 'react'
import useSWR from 'swr'

export type UseWordListResult = {
  /** The words to practice, without the known ones. */
  words: WordWithIndex[]
  /** All words of the chapter. */
  chapterWords: WordWithIndex[]
  isLoading: boolean
  error: Error | undefined
  retry: () => void
}

/**
 * Use word lists from the current selected dictionary.
 */
export function useWordList(): UseWordListResult {
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const { isReviewMode, reviewRecord } = useAtomValue(reviewModeInfoAtom)

  // Reset current chapter to 0, when currentChapter is greater than chapterCount, or is still -1 after a review.
  const isOutOfRange = currentChapter >= currentDictInfo.chapterCount || (currentChapter < 0 && !isReviewMode)
  if (isOutOfRange && !isOtherTabOpeningChapter()) {
    setCurrentChapter(0)
  }
  // The other tab gets this value too. Setting it before the right chapter arrives would move that tab to chapter 1.
  useEffect(() => {
    if (!isOutOfRange) return
    const timer = window.setTimeout(() => setCurrentChapter(0), OTHER_TAB_DELAY)
    return () => window.clearTimeout(timer)
  }, [isOutOfRange, setCurrentChapter])

  const { words: listWords } = useAtomValue(wordBookPracticeAtom)
  const isPracticeList = isPracticeListId(currentDictInfo.id)

  const isFirstChapter = !isReviewMode && currentDictInfo.id === 'cet4' && currentChapter === 0
  const { data: dictWordList, error, isLoading, mutate } = useSWR(isPracticeList ? null : currentDictInfo.url, wordListFetcher)
  // These words do not come from the dictionary. Its arrival must not restart a chapter that the user already types.
  const hasOwnWords = isFirstChapter || isReviewMode
  const wordList = hasOwnWords ? undefined : isPracticeList ? listWords : dictWordList

  const isOwnDict = isCustomDictId(currentDictInfo.id)
  // The user may have taken every word out of a chapter in the middle. The practice goes on with the one after it.
  const nextWithWords =
    isOwnDict && !isReviewMode && wordList && !wordList.some(({ chapter }) => chapter === currentChapter)
      ? wordList.find(({ chapter = 0 }) => chapter > currentChapter)?.chapter
      : undefined
  useEffect(() => {
    if (nextWithWords !== undefined) setCurrentChapter(nextWithWords)
  }, [nextWithWords, setCurrentChapter])

  const isSkippingKnown = useIsSkippingKnown()
  const areKnownWordsReady = useAreKnownWordsReady()
  const isWaiting = isSkippingKnown && !areKnownWordsReady

  // Those of a dictionary of the user are made anew with every change to it, and are not needed: see below.
  const sections = isOwnDict ? undefined : currentDictInfo.sections
  const newChapterWords: WordWithIndex[] = useMemo(() => {
    if (isWaiting) return []

    let newWords: Word[]
    if (isFirstChapter) {
      newWords = firstChapter
    } else if (isReviewMode) {
      newWords = reviewRecord?.words ?? []
    } else if (wordList) {
      const section = sections?.[currentChapter]
      // The words of the user know their chapter. Counting would be wrong for a moment after one was added or removed.
      newWords = isOwnDict
        ? wordList.filter(({ chapter }) => chapter === currentChapter)
        : section
          ? wordList.slice(section.start, section.end)
          : wordList.slice(currentChapter * CHAPTER_LENGTH, (currentChapter + 1) * CHAPTER_LENGTH)
    } else {
      newWords = []
    }

    // 记录原始 index, 并对 word.trans 做兜底处理
    return newWords.map((word, index) => ({ ...word, index, trans: toTransList(word.trans) }))
  }, [isWaiting, isFirstChapter, isReviewMode, wordList, reviewRecord?.words, currentChapter, sections, isOwnDict])

  // A change to another chapter, perhaps in another tab, must not restart the word that the user is typing.
  const chapterWordsRef = useRef(newChapterWords)
  if (isOwnDict && chapterWordsRef.current !== newChapterWords) {
    const isSame = JSON.stringify(chapterWordsRef.current) === JSON.stringify(newChapterWords)
    if (!isSame) chapterWordsRef.current = newChapterWords
  } else {
    chapterWordsRef.current = newChapterWords
  }
  const chapterWords = chapterWordsRef.current

  // Known as of now. A word marked during the chapter must not restart it.
  const { language } = currentDictInfo
  const words = useMemo(
    () => (isSkippingKnown ? chapterWords.filter((word) => !isKnownWord(word, language)) : chapterWords),
    [chapterWords, isSkippingKnown, language],
  )

  return { words, chapterWords, isLoading, error, retry: () => void mutate() }
}

const firstChapter = [
  { name: 'cancel', trans: ['vt. 取消， 撤销； 删去'], usphone: "'kænsl", ukphone: "'kænsl" },
  { name: 'explosive', trans: ['adj. 爆炸的； 极易引起争论的', 'n. 炸药'], usphone: "ɪk'splosɪv; ɪk'splozɪv", ukphone: "ɪk'spləusɪv" },
  { name: 'numerous', trans: ['adj. 众多的'], usphone: "'numərəs", ukphone: "'njuːmərəs" },
  { name: 'govern', trans: ['vi. 居支配地位， 占优势', 'vt. 统治，治理，支配'], usphone: "'ɡʌvɚn", ukphone: "'gʌvn" },
  { name: 'analyse', trans: ['vt. 分析； 分解； 解析'], usphone: "'æn(ə)laɪz", ukphone: "'ænəlaɪz" },
  { name: 'discourage', trans: ['vt. 使泄气， 使灰心； 阻止， 劝阻'], usphone: "dɪs'kɝɪdʒ", ukphone: "dɪs'kʌrɪdʒ" },
  { name: 'resemble', trans: ['vt. 像， 类似于'], usphone: "rɪ'zɛmbl", ukphone: "rɪ'zembl" },
  {
    name: 'remote',
    trans: ['adj. 遥远的； 偏僻的； 关系疏远的； 脱离的； 微乎其微的； 孤高的， 冷淡的； 遥控的'],
    usphone: "rɪ'mot",
    ukphone: "rɪ'məut",
  },
  { name: 'salary', trans: ['n. 薪金， 薪水'], usphone: "'sæləri", ukphone: "'sæləri" },
  { name: 'pollution', trans: ['n. 污染， 污染物'], usphone: "pə'luʃən", ukphone: "pə'luːʃn" },
  { name: 'pretend', trans: ['v. 装作， 假装'], usphone: "prɪ'tɛnd", ukphone: "prɪ'tend" },
  { name: 'kettle', trans: ['n. 水壶'], usphone: "'kɛtl", ukphone: "'ketl" },
  { name: 'wreck', trans: ['n. 失事；残骸；精神或身体已垮的人', 'vt. 破坏'], usphone: 'rɛk', ukphone: 'rek' },
  { name: 'drunk', trans: ['adj. 醉的； 陶醉的'], usphone: 'drʌŋk', ukphone: 'drʌŋk' },
  { name: 'calculate', trans: ['v. 计算； 估计； 计划'], usphone: "'kælkjulet", ukphone: "'kælkjuleɪt" },
  { name: 'persistent', trans: ['adj. 坚持的， 不屈不挠的； 持续不断的； 反复出现的'], usphone: "pə'zɪstənt", ukphone: "pə'sɪstənt" },
  { name: 'sake', trans: ['n. 缘故， 理由'], usphone: 'sek', ukphone: 'seɪk' },
  { name: 'conceal', trans: ['vt. 把…隐藏起来， 掩盖， 隐瞒'], usphone: "kən'sil", ukphone: "kən'siːl" },
  { name: 'audience', trans: ['n. 听众， 观众， 读者'], usphone: "'ɔdɪəns", ukphone: "'ɔːdiəns" },
  { name: 'meanwhile', trans: ['adv. 与此同时'], usphone: "'minwaɪl", ukphone: "'miːnwaɪl" },
]
