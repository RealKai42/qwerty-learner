import { isWordListCenterOpenAtom, wordListCenterTabAtom } from '@/store'
import { useSetAtom } from 'jotai'
import { ArrowRight, BookOpen, FileText, ListChecks } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

type FeatureCard = {
  key: string
  label: string
  description: string
  icon: ReactNode
  onSelect: () => void
}

/** 总览：保留原来的四张功能卡片 */
export default function FeatureOverview() {
  const setIsWordListOpen = useSetAtom(isWordListCenterOpenAtom)
  const setWordListTab = useSetAtom(wordListCenterTabAtom)
  const navigate = useNavigate()

  const openWordList = (tab: number) => {
    setWordListTab(tab)
    setIsWordListOpen(true)
  }

  const features: FeatureCard[] = [
    {
      key: 'dict',
      label: '词库单词',
      description: '浏览当前词库的全部单词，按章节、练习状态筛选，可加入词单',
      icon: <BookOpen className="h-5 w-5" />,
      onSelect: () => openWordList(0),
    },
    {
      key: 'error',
      label: '生词本',
      description: '汇总当前词库的错词，按错误次数或最近出错排序',
      icon: <ListChecks className="h-5 w-5" />,
      onSelect: () => openWordList(1),
    },
    {
      key: 'mine',
      label: '我的词单',
      description: '自建词单，收藏单词后可以直接开始练习',
      icon: <ListChecks className="h-5 w-5" />,
      onSelect: () => openWordList(2),
    },
    {
      key: 'markdown',
      label: 'Markdown 单元练习',
      description: '粘贴整段 Markdown，按分割线切分单元，加粗词作为打字练习',
      icon: <FileText className="h-5 w-5" />,
      onSelect: () => navigate('/markdown'),
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {features.map((feature) => (
        <button
          key={feature.key}
          type="button"
          onClick={feature.onSelect}
          aria-label={feature.label}
          className="group flex items-start gap-3 rounded-xl border border-gray-100 bg-stone-50 p-4 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50 focus:outline-none focus-visible:border-indigo-300 dark:border-gray-700 dark:bg-gray-900 dark:hover:border-indigo-700 dark:hover:bg-gray-700"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-500 dark:bg-indigo-900/60 dark:text-indigo-300">
            {feature.icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-gray-700 dark:text-gray-200">{feature.label}</span>
            <span className="mt-1 block text-xs leading-5 text-gray-400">{feature.description}</span>
          </span>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-gray-300 transition-colors group-hover:text-indigo-400" />
        </button>
      ))}
    </div>
  )
}
