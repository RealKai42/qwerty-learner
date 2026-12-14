import ListManagerPanel from './components/ListManagerPanel'
import PromptLibraryPanel from './components/PromptLibraryPanel'
import ReadingPanel from './components/ReadingPanel'
import StartPanel from './components/StartPanel'
import TextPracticePanel from './components/TextPracticePanel'
import Layout from '@/components/Layout'
import WordListCenter from '@/components/WordListCenter'
import classNames from 'classnames'
import { AlignLeft, ArrowLeft, BookOpen, ListChecks, Newspaper, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

type TabKey = 'overview' | 'text' | 'lists' | 'prompts' | 'reading'

const TABS: Array<{ key: TabKey; label: string; icon: ReactNode }> = [
  { key: 'overview', label: '开始', icon: <BookOpen className="h-4 w-4" /> },
  { key: 'text', label: '长文本练习', icon: <AlignLeft className="h-4 w-4" /> },
  { key: 'lists', label: '列表管理', icon: <ListChecks className="h-4 w-4" /> },
  { key: 'prompts', label: '常用提示词', icon: <Sparkles className="h-4 w-4" /> },
  { key: 'reading', label: '阅读模式', icon: <Newspaper className="h-4 w-4" /> },
]

/**
 * 学习工具（功能中心）独立页面。
 * 左侧竖向 Tab 为「大量选项卡」预留位置，后续脚本 Tab 也挂在这里。
 */
export default function CenterPage() {
  const [tab, setTab] = useState<TabKey>('overview')
  const navigate = useNavigate()

  return (
    <Layout>
      <div className="customized-scrollbar flex min-h-0 w-full flex-1 justify-center overflow-y-auto px-6 py-8">
        <div className={classNames('w-full', tab === 'reading' ? 'max-w-[90rem]' : 'max-w-5xl')}>
          <div className="mb-6 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-700 dark:text-gray-100">学习工具</h1>
              <p className="mt-1 text-xs text-gray-400">长文本、阅读、列表与提示词都在这里</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-500 transition-colors hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-700"
            >
              <ArrowLeft className="h-4 w-4" />
              返回练习
            </button>
          </div>

          <div className="flex flex-col gap-6 sm:flex-row">
            <nav className="flex w-full shrink-0 flex-col gap-1 sm:w-44">
              {TABS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={classNames(
                    'flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    tab === item.key
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-gray-700 dark:text-indigo-300'
                      : 'text-gray-500 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700',
                  )}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </nav>

            <section className="min-w-0 flex-1">
              {tab === 'overview' && <StartPanel onOpenText={() => setTab('text')} onOpenReading={() => setTab('reading')} />}
              {tab === 'text' && <TextPracticePanel />}
              {tab === 'lists' && <ListManagerPanel />}
              {tab === 'prompts' && <PromptLibraryPanel />}
              {tab === 'reading' && <ReadingPanel onStartTextPractice={() => setTab('text')} />}
            </section>
          </div>
        </div>
      </div>

      <WordListCenter />
    </Layout>
  )
}
