import { CHAPTER_LENGTH } from '@/constants'
import { buildListChapters } from '@/core/practice/list-chapter'
import {
  chapterLengthAtom,
  currentChapterAtom,
  wordDictationConfigAtom,
  ignoreProficiencyAtom,
  currentDictInfoAtom,
  markdownChapterCountAtom,
  markdownPracticeAtom,
  mdMaxTokensPerUnitAtom,
  dictationStatsSourceAtom,
  reviewModeInfoAtom,
  listPracticeAtom,
} from '@/store'
import type { MarkdownWordMeta, Word, WordWithIndex } from '@/typings/index'
import { db } from '@/utils/db'
import type { IMarkdownUnit } from '@/utils/db/markdown-list'
import { useMarkdownUnits } from '@/utils/db/word-list'
import { extractPracticeWords } from '@/utils/markdown/parser'
import { wordListFetcher } from '@/utils/wordListFetcher'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useEffect, useMemo } from 'react'
import useSWR from 'swr'

export type UseWordListResult = {
  words: WordWithIndex[]
  isLoading: boolean
  error: Error | undefined
}

/**
 * Use word lists from the current selected dictionary.
 * 当 Markdown 单元练习开启时，改用该词单拍平后的加粗词。
 */
export function useWordList(): UseWordListResult {
  const currentDictInfo = useAtomValue(currentDictInfoAtom)
  const [currentChapter, setCurrentChapter] = useAtom(currentChapterAtom)
  const { isReviewMode, reviewRecord } = useAtomValue(reviewModeInfoAtom)
  const listPractice = useAtomValue(listPracticeAtom)
  const markdownPractice = useAtomValue(markdownPracticeAtom)
  const wordDictationConfig = useAtomValue(wordDictationConfigAtom)
  const dictationStatsSource = useAtomValue(dictationStatsSourceAtom)
  const useTypingRusty = wordDictationConfig.isOpen && dictationStatsSource === 'typing-rusty'
  const statsMode = wordDictationConfig.isOpen && dictationStatsSource === 'dictation' ? 'dictation' : 'typing'

  // Markdown 练习：chapter = 页索引（0-based）
  const isMarkdownPractice = markdownPractice !== null && !isReviewMode
  const markdownListId = isMarkdownPractice ? markdownPractice?.listId : undefined

  // Reset current chapter to 0 for normal dictionaries only; MD clamps against its own page count.
  // 放到 effect 里，并等 markdownPractice atom 从 storage 初始化完，避免刷新后首渲染误判为词库而丢章节。
  useEffect(() => {
    if (isMarkdownPractice) return
    if (markdownPractice !== null || window.localStorage.getItem('markdownPracticeInfo')) return
    if (currentChapter >= currentDictInfo.chapterCount) setCurrentChapter(0)
  }, [currentChapter, currentDictInfo.chapterCount, isMarkdownPractice, markdownPractice, setCurrentChapter])

  const chapterLength = useAtomValue(chapterLengthAtom)
  const mdMaxTokensPerUnit = useAtomValue(mdMaxTokensPerUnitAtom)
  const ignoreProficiency = useAtomValue(ignoreProficiencyAtom)
  const markdownUnits = useMarkdownUnits(markdownListId, statsMode)
  const unitsForMode = useTypingRusty ? markdownUnits.filter((unit) => unit.rusty) : markdownUnits
  const markdownList = useLiveQuery(
    async () => (markdownListId === undefined ? undefined : db.wordLists.get(markdownListId)),
    [markdownListId],
  )
  const completedPractices = (statsMode === 'dictation' ? markdownList?.dictationPracticeCount : markdownList?.practiceCount) ?? 0
  const markdownChapters = useMemo(
    () => (isMarkdownPractice ? buildListChapters(unitsForMode, chapterLength, completedPractices, ignoreProficiency) : []),
    [chapterLength, completedPractices, ignoreProficiency, isMarkdownPractice, unitsForMode],
  )
  const markdownChapterCount = isMarkdownPractice ? Math.max(1, markdownChapters.length) : 0
  const setMarkdownChapterCount = useSetAtom(markdownChapterCountAtom)

  useEffect(() => {
    setMarkdownChapterCount(markdownChapterCount)
  }, [markdownChapterCount, setMarkdownChapterCount])

  useEffect(() => {
    if (!isMarkdownPractice) return
    if (unitsForMode.length === 0) return
    // 数据未加载时章节数会被算成 1，不能据此重置章节，否则刷新后立即开始会丢进度
    if (markdownChapterCount > 0 && currentChapter >= markdownChapterCount) {
      setCurrentChapter(markdownChapterCount - 1)
    }
  }, [currentChapter, isMarkdownPractice, markdownChapterCount, unitsForMode, setCurrentChapter])

  const isFirstChapter = !isReviewMode && !isMarkdownPractice && currentDictInfo.id === 'cet4' && currentChapter === 0
  const { data: wordList, error, isLoading } = useSWR(currentDictInfo.url, wordListFetcher)

  const words: WordWithIndex[] = useMemo(() => {
    if (isMarkdownPractice) {
      const pageUnits = markdownChapters[currentChapter]?.items ?? []
      const dictByName = wordList ? new Map(wordList.map((word) => [word.name.toLowerCase(), word])) : undefined
      return buildMarkdownWords(pageUnits, dictByName, mdMaxTokensPerUnit)
    }

    let newWords: Word[]
    if (isFirstChapter) {
      newWords = firstChapter
    } else if (isReviewMode) {
      const reviewWords = reviewRecord?.words ?? []
      newWords = listPractice ? reviewWords.slice(currentChapter * chapterLength, (currentChapter + 1) * chapterLength) : reviewWords
    } else if (wordList) {
      newWords = wordList.slice(currentChapter * CHAPTER_LENGTH, (currentChapter + 1) * CHAPTER_LENGTH)
    } else {
      newWords = []
    }

    // 记录原始 index, 并对 word.trans 做兜底处理
    return newWords.map((word, index) => {
      let trans: string[]
      if (Array.isArray(word.trans)) {
        trans = word.trans.filter((item) => typeof item === 'string')
      } else if (word.trans === null || word.trans === undefined || typeof word.trans === 'object') {
        trans = []
      } else {
        trans = [String(word.trans)]
      }
      return {
        ...word,
        index,
        trans,
      }
    })
  }, [
    isFirstChapter,
    isMarkdownPractice,
    isReviewMode,
    markdownChapters,
    mdMaxTokensPerUnit,
    wordList,
    reviewRecord?.words,
    currentChapter,
    listPractice,
    chapterLength,
  ])

  return { words, isLoading: isMarkdownPractice ? markdownUnits === undefined : isLoading, error }
}

/** 把 Markdown 单元里的加粗词拍平成现有的章节单词结构；音标从当前词典补齐，释义保持为空 */
function buildMarkdownWords(units: IMarkdownUnit[], dictByName?: Map<string, Word>, maxTokensPerUnit = 0): WordWithIndex[] {
  const words: WordWithIndex[] = []

  for (const unit of units) {
    const parsed = extractPracticeWords(unit.source)
    const practiceWords = unit.words?.length ? unit.words : parsed.words
    const tipaSet = new Set(parsed.tipaIndexes)
    const boldCount = practiceWords.length

    const selectedCount = maxTokensPerUnit > 0 ? Math.min(maxTokensPerUnit, practiceWords.length) : practiceWords.length
    practiceWords.slice(0, selectedCount).forEach((text, boldIndex) => {
      const markdown: MarkdownWordMeta = {
        unitIndex: unit.index,
        boldIndex,
        boldCount,
        unitSource: unit.source,
        unitWords: practiceWords,
        isTipa: tipaSet.has(boldIndex),
        readMode: unit.readMode,
      }
      const dictWord = dictByName?.get(text.toLowerCase())
      words.push({
        name: text,
        trans: dictWord?.trans ?? [],
        usphone: dictWord?.usphone ?? '',
        ukphone: dictWord?.ukphone ?? '',
        index: words.length,
        entryId: unit.id,
        entryStats: {
          level: unit.level ?? 0,
          streak: unit.streak ?? 0,
          correctCount: unit.correctCount ?? 0,
          rusty: unit.rusty ?? false,
          mastered: unit.mastered ?? false,
          autoLevelDisabled: unit.autoLevelDisabled ?? false,
        },
        markdown,
      })
    })
  }

  return words
}

const firstChapter = [
  { name: 'cancel', trans: ['取消， 撤销； 删去'], usphone: "'kænsl", ukphone: "'kænsl" },
  { name: 'explosive', trans: ['爆炸的； 极易引起争论的', '炸药'], usphone: "ɪk'splosɪv; ɪk'splozɪv", ukphone: "ɪk'spləusɪv" },
  { name: 'numerous', trans: ['众多的'], usphone: "'numərəs", ukphone: "'njuːmərəs" },
  { name: 'govern', trans: ['居支配地位， 占优势', '统治，治理，支配'], usphone: "'ɡʌvɚn", ukphone: "'gʌvn" },
  { name: 'analyse', trans: ['分析； 分解； 解析'], usphone: "'æn(ə)laɪz", ukphone: "'ænəlaɪz" },
  { name: 'discourage', trans: ['使泄气， 使灰心； 阻止， 劝阻'], usphone: "dɪs'kɝɪdʒ", ukphone: "dɪs'kʌrɪdʒ" },
  { name: 'resemble', trans: ['像， 类似于'], usphone: "rɪ'zɛmbl", ukphone: "rɪ'zembl" },
  {
    name: 'remote',
    trans: ['遥远的； 偏僻的； 关系疏远的； 脱离的； 微乎其微的； 孤高的， 冷淡的； 遥控的'],
    usphone: "rɪ'mot",
    ukphone: "rɪ'məut",
  },
  { name: 'salary', trans: ['薪金， 薪水'], usphone: "'sæləri", ukphone: "'sæləri" },
  { name: 'pollution', trans: ['污染， 污染物'], usphone: "pə'luʃən", ukphone: "pə'luːʃn" },
  { name: 'pretend', trans: ['装作， 假装'], usphone: "prɪ'tɛnd", ukphone: "prɪ'tend" },
  { name: 'kettle', trans: ['水壶'], usphone: "'kɛtl", ukphone: "'ketl" },
  { name: 'wreck', trans: ['失事；残骸；精神或身体已垮的人', '破坏'], usphone: 'rɛk', ukphone: 'rek' },
  { name: 'drunk', trans: ['醉的； 陶醉的'], usphone: 'drʌŋk', ukphone: 'drʌŋk' },
  { name: 'calculate', trans: ['计算； 估计； 计划'], usphone: "'kælkjulet", ukphone: "'kælkjuleɪt" },
  { name: 'persistent', trans: ['坚持的， 不屈不挠的； 持续不断的； 反复出现的'], usphone: "pə'zɪstənt", ukphone: "pə'sɪstənt" },
  { name: 'sake', trans: ['缘故， 理由'], usphone: 'sek', ukphone: 'seɪk' },
  { name: 'conceal', trans: ['把…隐藏起来， 掩盖， 隐瞒'], usphone: "kən'sil", ukphone: "kən'siːl" },
  { name: 'audience', trans: ['听众， 观众， 读者'], usphone: "'ɔdɪəns", ukphone: "'ɔːdɪəns" },
  { name: 'meanwhile', trans: ['与此同时'], usphone: "'minwaɪl", ukphone: "'miːnwaɪl" },
]
