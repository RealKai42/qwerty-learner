import { useDictWordStats } from '../hooks/useDictWordStats'
import { useQuickPronunciation } from '../hooks/useQuickPronunciation'
import { normalizeTrans } from '../trans'
import WordListRow from './WordListRow'
import { VolumeIcon } from '@/components/WordPronunciationIcon/VolumeIcon'
import { CHAPTER_LENGTH } from '@/constants'
import { currentDictInfoAtom } from '@/store'
import type { Word } from '@/typings'
import { wordListFetcher } from '@/utils/wordListFetcher'
import classNames from 'classnames'
import { useAtomValue } from 'jotai'
import { Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'

type StatusFilter = 'all' | 'untrained' | 'trained' | 'wrong'

const PAGE_SIZE = 50

const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'untrained', label: '未练习' },
  { value: 'trained', label: '已练习' },
  { value: 'wrong', label: '曾出错' },
]

const iconButtonClass =
  'rounded p-1 text-gray-400 transition-colors hover:bg-indigo-100 hover:text-indigo-500 focus:outline-none dark:hover:bg-gray-600'

/**
 * 词库单词：浏览当前词库的全部单词，支持按章节、练习状态和关键字过滤。
 */
export default function DictWordsPanel({ onAddWord }: { onAddWord: (word: Word, dict: string) => void }) {
  const dict = useAtomValue(currentDictInfoAtom)
  const { data: wordList, isLoading } = useSWR(dict.url, wordListFetcher)
  const { stats } = useDictWordStats(dict.id)
  const playWord = useQuickPronunciation()

  const [keyword, setKeyword] = useState('')
  const [chapter, setChapter] = useState(-1)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [page, setPage] = useState(0)

  useEffect(() => {
    setPage(0)
  }, [keyword, chapter, status, dict.id])

  const filtered = useMemo(() => {
    let list = (wordList ?? []).map((word) => ({ ...word, trans: normalizeTrans(word.trans) }))

    if (chapter >= 0) {
      list = list.slice(chapter * CHAPTER_LENGTH, (chapter + 1) * CHAPTER_LENGTH)
    }

    const lowerKeyword = keyword.trim().toLowerCase()
    if (lowerKeyword) {
      list = list.filter(
        (word) => word.name.toLowerCase().includes(lowerKeyword) || word.trans.some((item) => item.toLowerCase().includes(lowerKeyword)),
      )
    }

    if (status === 'untrained') list = list.filter((word) => !stats.has(word.name))
    if (status === 'trained') list = list.filter((word) => stats.has(word.name))
    if (status === 'wrong') list = list.filter((word) => (stats.get(word.name)?.wrongCount ?? 0) > 0)

    return list
  }, [chapter, keyword, stats, status, wordList])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const pageWords = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-neutral-100 px-5 py-3 dark:border-neutral-700">
        <input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="搜索单词或释义"
          className="h-9 w-56 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        />
        <select
          value={chapter}
          onChange={(event) => setChapter(Number(event.target.value))}
          className="h-9 rounded-lg border border-gray-200 bg-white px-2 text-sm text-gray-600 outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200"
        >
          <option value={-1}>全部章节</option>
          {Array.from({ length: dict.chapterCount }, (_, index) => (
            <option key={index} value={index}>
              第 {index + 1} 章
            </option>
          ))}
        </select>
        <div className="flex overflow-hidden rounded-lg border border-gray-200 text-sm dark:border-gray-600">
          {STATUS_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={classNames(
                'px-3 py-1.5 transition-colors',
                status === option.value
                  ? 'bg-indigo-400 text-white'
                  : 'bg-white text-gray-500 hover:bg-indigo-50 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-gray-400">共 {filtered.length} 词</span>
      </div>

      <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {!wordList && isLoading ? (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">加载中…</div>
        ) : pageWords.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">没有匹配的单词</div>
        ) : (
          pageWords.map((word, index) => {
            const stat = stats.get(word.name)
            return (
              <WordListRow
                key={`${word.name}-${index}`}
                word={word}
                meta={
                  stat ? (
                    <span className={classNames('shrink-0 text-xs', stat.wrongCount > 0 ? 'text-red-400' : 'text-gray-400')}>
                      练 {stat.practiceCount} · 错 {stat.wrongCount}
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs text-gray-300 dark:text-gray-500">未练习</span>
                  )
                }
                actions={
                  <>
                    <button type="button" className={iconButtonClass} title="播放发音" onClick={() => playWord(word.name)}>
                      <VolumeIcon className="h-4 w-4" />
                    </button>
                    <button type="button" className={iconButtonClass} title="加入词单" onClick={() => onAddWord(word, dict.id)}>
                      <Plus className="h-4 w-4" />
                    </button>
                  </>
                }
              />
            )
          })
        )}
      </div>

      {pageCount > 1 && (
        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-neutral-100 px-5 py-2 text-xs text-gray-500 dark:border-neutral-700">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            className="rounded px-2 py-1 hover:bg-indigo-50 disabled:opacity-40 dark:hover:bg-gray-700"
          >
            上一页
          </button>
          <span>
            {currentPage + 1} / {pageCount}
          </span>
          <button
            type="button"
            disabled={currentPage >= pageCount - 1}
            onClick={() => setPage(currentPage + 1)}
            className="rounded px-2 py-1 hover:bg-indigo-50 disabled:opacity-40 dark:hover:bg-gray-700"
          >
            下一页
          </button>
        </div>
      )}
    </div>
  )
}
