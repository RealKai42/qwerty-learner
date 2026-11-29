import { useQuickPronunciation } from '../hooks/useQuickPronunciation'
import { normalizeTrans } from '../trans'
import WordListRow from './WordListRow'
import { VolumeIcon } from '@/components/WordPronunciationIcon/VolumeIcon'
import useErrorWordData from '@/pages/Gallery-N/hooks/useErrorWords'
import { currentDictInfoAtom } from '@/store'
import type { Word } from '@/typings'
import { timeStamp2String } from '@/utils'
import { addWordsToWordList, getOrCreateWordListByName } from '@/utils/db/word-list'
import classNames from 'classnames'
import { useAtomValue } from 'jotai'
import { Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

type SortBy = 'count' | 'recent'

const iconButtonClass =
  'rounded p-1 text-gray-400 transition-colors hover:bg-indigo-100 hover:text-indigo-500 focus:outline-none dark:hover:bg-gray-600'

/**
 * 生词本：汇总当前词库所有出错的单词，可以按错误次数 / 最近出错排序，并一键建成词单。
 */
export default function ErrorWordsPanel({ onAddWord }: { onAddWord: (word: Word, dict: string) => void }) {
  const dict = useAtomValue(currentDictInfoAtom)
  const { errorWordData, isLoading } = useErrorWordData(dict, false)
  const playWord = useQuickPronunciation()

  const [keyword, setKeyword] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('count')
  const [notice, setNotice] = useState('')
  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    if (!notice) return

    const timer = window.setTimeout(() => setNotice(''), 3000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const filtered = useMemo(() => {
    const lowerKeyword = keyword.trim().toLowerCase()
    const list = lowerKeyword
      ? errorWordData.filter(
          (item) =>
            item.word.toLowerCase().includes(lowerKeyword) ||
            normalizeTrans(item.originData.trans).some((trans) => trans.toLowerCase().includes(lowerKeyword)),
        )
      : [...errorWordData]

    return list.sort((a, b) => (sortBy === 'count' ? b.errorCount - a.errorCount : b.latestErrorTime - a.latestErrorTime))
  }, [errorWordData, keyword, sortBy])

  const handleAddAllToWordList = async () => {
    if (errorWordData.length === 0 || isAdding) return

    setIsAdding(true)
    try {
      const listName = `错词 · ${dict.name}`
      const listId = await getOrCreateWordListByName(listName)
      const addedCount = await addWordsToWordList(
        listId,
        errorWordData.map((item) => ({ word: item.originData, dict: dict.id })),
      )
      setNotice(addedCount > 0 ? `已加入「${listName}」${addedCount} 个单词` : `这些错词已经在「${listName}」里了`)
    } catch (error) {
      console.error(error)
      setNotice('加入词单失败，请重试')
    } finally {
      setIsAdding(false)
    }
  }

  const isEmpty = !isLoading && filtered.length === 0

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-neutral-100 px-5 py-3 dark:border-neutral-700">
        <input
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="搜索错词"
          className="h-9 w-56 rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-indigo-400 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100"
        />
        <div className="flex overflow-hidden rounded-lg border border-gray-200 text-sm dark:border-gray-600">
          <button
            type="button"
            onClick={() => setSortBy('count')}
            className={classNames(
              'px-3 py-1.5 transition-colors',
              sortBy === 'count'
                ? 'bg-indigo-400 text-white'
                : 'bg-white text-gray-500 hover:bg-indigo-50 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600',
            )}
          >
            错误最多
          </button>
          <button
            type="button"
            onClick={() => setSortBy('recent')}
            className={classNames(
              'px-3 py-1.5 transition-colors',
              sortBy === 'recent'
                ? 'bg-indigo-400 text-white'
                : 'bg-white text-gray-500 hover:bg-indigo-50 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600',
            )}
          >
            最近出错
          </button>
        </div>
        <div className="ml-auto flex items-center gap-3">
          {notice && <span className="text-xs text-indigo-500">{notice}</span>}
          <span className="text-xs text-gray-400">
            {dict.name} · 共 {errorWordData.length} 个错词
          </span>
          <button
            type="button"
            disabled={errorWordData.length === 0 || isAdding}
            onClick={() => void handleAddAllToWordList()}
            className="h-9 rounded-lg border border-indigo-300 px-3 text-sm text-indigo-500 transition-colors hover:bg-indigo-50 disabled:opacity-40 dark:border-indigo-500 dark:hover:bg-gray-700"
          >
            全部加入词单
          </button>
        </div>
      </div>

      <div className="customized-scrollbar min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {isLoading && errorWordData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-gray-400">加载中…</div>
        ) : isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-sm text-gray-400">
            <span>{keyword.trim() ? '没有匹配的错词' : '当前词库还没有错词'}</span>
            {!keyword.trim() && <span className="text-xs text-gray-300 dark:text-gray-500">练习中出错的单词会自动记录在这里</span>}
          </div>
        ) : (
          filtered.map((item) => (
            <WordListRow
              key={item.word}
              word={item.originData}
              meta={
                <>
                  <span className="shrink-0 text-xs text-red-400">错 {item.errorCount} 次</span>
                  {item.errorChar.length > 0 && (
                    <span className="shrink-0 font-mono text-xs text-gray-400">常错 {item.errorChar.slice(0, 3).join(' ')}</span>
                  )}
                  <span className="shrink-0 text-xs text-gray-300 dark:text-gray-500">{timeStamp2String(item.latestErrorTime)}</span>
                </>
              }
              actions={
                <>
                  <button type="button" className={iconButtonClass} title="播放发音" onClick={() => playWord(item.word)}>
                    <VolumeIcon className="h-4 w-4" />
                  </button>
                  <button type="button" className={iconButtonClass} title="加入词单" onClick={() => onAddWord(item.originData, dict.id)}>
                    <Plus className="h-4 w-4" />
                  </button>
                </>
              }
            />
          ))
        )}
      </div>
    </div>
  )
}
