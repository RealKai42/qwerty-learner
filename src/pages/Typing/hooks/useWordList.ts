import { useIsSkippingKnown } from './useIsSkippingKnown'
import { CHAPTER_LENGTH } from '@/constants'
import { currentChapterAtom, currentDictInfoAtom, reviewModeInfoAtom } from '@/store'
import { OTHER_TAB_DELAY, isOtherTabOpeningChapter } from '@/store/otherTab'
import { isPracticeListId, wordBookPracticeAtom } from '@/store/wordBookAtom'
import type { Word, WordWithIndex } from '@/typings/index'
import { isKnownWord, useAreKnownWordsReady } from '@/utils/db/known-words'
import { toTransList, wordListFetcher } from '@/utils/wordListFetcher'
import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useMemo } from 'react'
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

  const isSkippingKnown = useIsSkippingKnown()
  const areKnownWordsReady = useAreKnownWordsReady()
  const isWaiting = isSkippingKnown && !areKnownWordsReady

  const chapterWords: WordWithIndex[] = useMemo(() => {
    if (isWaiting) return []

    let newWords: Word[]
    if (isFirstChapter) {
      newWords = firstChapter
    } else if (isReviewMode) {
      newWords = reviewRecord?.words ?? []
    } else if (wordList) {
      const section = currentDictInfo.sections?.[currentChapter]
      newWords = section
        ? wordList.slice(section.start, section.end)
        : wordList.slice(currentChapter * CHAPTER_LENGTH, (currentChapter + 1) * CHAPTER_LENGTH)
    } else {
      newWords = []
    }

    // 记录原始 index, 并对 word.trans 做兜底处理
    return newWords.map((word, index) => ({ ...word, index, trans: toTransList(word.trans) }))
  }, [isWaiting, isFirstChapter, isReviewMode, wordList, reviewRecord?.words, currentChapter, currentDictInfo.sections])

  // Known as of now. A word marked during the chapter must not restart it.
  const { language } = currentDictInfo
  const words = useMemo(
    () => (isSkippingKnown ? chapterWords.filter((word) => !isKnownWord(word, language)) : chapterWords),
    [chapterWords, isSkippingKnown, language],
  )

  return { words, chapterWords, isLoading, error, retry: () => void mutate() }
}

const firstChapter = [
  { name: 'cancel', trans: ['取消， 撤销； 删去 (vt.)'], usphone: "'kænsl", ukphone: "'kænsl" },
  { name: 'explosive', trans: ['爆炸的； 极易引起争论的 (adj.)', '炸药 (n.)'], usphone: "ɪk'splosɪv; ɪk'splozɪv", ukphone: "ɪk'spləusɪv" },
  { name: 'numerous', trans: ['众多的 (adj.)'], usphone: "'numərəs", ukphone: "'njuːmərəs" },
  { name: 'govern', trans: ['居支配地位， 占优势 (vi.)', '统治，治理，支配 (vt.)'], usphone: "'ɡʌvɚn", ukphone: "'gʌvn" },
  { name: 'analyse', trans: ['分析； 分解； 解析 (vt.)'], usphone: "'æn(ə)laɪz", ukphone: "'ænəlaɪz" },
  { name: 'discourage', trans: ['使泄气， 使灰心； 阻止， 劝阻 (vt.)'], usphone: "dɪs'kɝɪdʒ", ukphone: "dɪs'kʌrɪdʒ" },
  { name: 'resemble', trans: ['像， 类似于 (vt.)'], usphone: "rɪ'zɛmbl", ukphone: "rɪ'zembl" },
  {
    name: 'remote',
    trans: ['遥远的； 偏僻的； 关系疏远的； 脱离的； 微乎其微的； 孤高的， 冷淡的； 遥控的 (adj.)'],
    usphone: "rɪ'mot",
    ukphone: "rɪ'məut",
  },
  { name: 'salary', trans: ['薪金， 薪水 (n.)'], usphone: "'sæləri", ukphone: "'sæləri" },
  { name: 'pollution', trans: ['污染， 污染物 (n.)'], usphone: "pə'luʃən", ukphone: "pə'luːʃn" },
  { name: 'pretend', trans: ['装作， 假装 (v.)'], usphone: "prɪ'tɛnd", ukphone: "prɪ'tend" },
  { name: 'kettle', trans: ['水壶 (n.)'], usphone: "'kɛtl", ukphone: "'ketl" },
  { name: 'wreck', trans: ['失事；残骸；精神或身体已垮的人 (n.)', '破坏 (vt.)'], usphone: 'rɛk', ukphone: 'rek' },
  { name: 'drunk', trans: ['醉的； 陶醉的 (adj.)'], usphone: 'drʌŋk', ukphone: 'drʌŋk' },
  { name: 'calculate', trans: ['计算； 估计； 计划 (v.)'], usphone: "'kælkjulet", ukphone: "'kælkjuleɪt" },
  { name: 'persistent', trans: ['坚持的， 不屈不挠的； 持续不断的； 反复出现的 (adj.)'], usphone: "pə'zɪstənt", ukphone: "pə'sɪstənt" },
  { name: 'sake', trans: ['缘故， 理由 (n.)'], usphone: 'sek', ukphone: 'seɪk' },
  { name: 'conceal', trans: ['把…隐藏起来， 掩盖， 隐瞒 (vt.)'], usphone: "kən'sil", ukphone: "kən'siːl" },
  { name: 'audience', trans: ['听众， 观众， 读者 (n.)'], usphone: "'ɔdɪəns", ukphone: "'ɔːdiəns" },
  { name: 'meanwhile', trans: ['与此同时 (adv.)'], usphone: "'minwaɪl", ukphone: "'miːnwaɪl" },
]
