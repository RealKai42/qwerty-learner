import ExportButton from './ExportButton'
import WordBookRow from './WordBookRow'
import { useWordBookPractice } from './useWordBookPractice'
import Layout from '@/components/Layout'
import Pagination, { ITEM_PER_PAGE } from '@/pages/ErrorBook/Pagination'
import type { LanguageType } from '@/typings'
import { removeFromWordBook, useWordBook } from '@/utils/db/word-book'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import IconX from '~icons/tabler/x'

const LANGUAGE_NAMES: Record<LanguageType, string> = {
  en: '英语',
  code: 'Code',
  romaji: '日语（罗马音）',
  ja: '日语',
  zh: '中文',
  de: '德语',
  kk: '哈萨克语',
  hapin: '哈萨克语（哈拼）',
  id: '印尼语',
}

export default function WordBookPage() {
  const allEntries = useWordBook()
  const navigate = useNavigate()
  const { start, previous, goBack } = useWordBookPractice()

  // Pronunciation and typing rules belong to a language, so each language is a list of its own.
  const languages = useMemo(() => Array.from(new Set(allEntries?.map((entry) => entry.language))), [allEntries])
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageType>()
  const language = selectedLanguage && languages.includes(selectedLanguage) ? selectedLanguage : languages[0]
  const entries = useMemo(() => allEntries?.filter((entry) => entry.language === language) ?? [], [allEntries, language])

  const [selectedPage, setSelectedPage] = useState(1)
  const totalPages = Math.max(Math.ceil(entries.length / ITEM_PER_PAGE), 1)
  // Removing the last word of the last page leaves that page.
  const page = Math.min(selectedPage, totalPages)
  const pageEntries = entries.slice((page - 1) * ITEM_PER_PAGE, page * ITEM_PER_PAGE)

  const setPage = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) setSelectedPage(newPage)
  }

  return (
    <Layout>
      <div className="flex h-full w-5/6 max-w-6xl flex-1 flex-col overflow-hidden pb-4 pt-8">
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">生词本</h1>
          {entries.length > 0 && <span className="text-gray-500 dark:text-gray-400">{entries.length} 词</span>}
          <div className="ml-auto flex items-center gap-3">
            {previous && (
              <button
                type="button"
                className="text-sm text-indigo-500 hover:underline focus:outline-none dark:text-indigo-300"
                onClick={goBack}
              >
                回到 {previous.name}
              </button>
            )}
            {entries.length > 0 && (
              <>
                <ExportButton entries={entries} />
                <button type="button" className="my-btn-primary h-9 text-base" onClick={() => start(entries)}>
                  开始练习
                </button>
              </>
            )}
            <button type="button" aria-label="关闭生词本" onClick={() => navigate('/')} className="focus:outline-none">
              <IconX className="h-7 w-7 text-gray-400" />
            </button>
          </div>
        </div>

        {languages.length > 1 && (
          <div role="group" aria-label="语言" className="mt-4 flex gap-2">
            {languages.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={item === language}
                onClick={() => {
                  setSelectedLanguage(item)
                  setSelectedPage(1)
                }}
                className={`rounded-lg px-3 py-1 focus:outline-none ${
                  item === language
                    ? 'bg-indigo-500 text-white'
                    : 'text-gray-600 hover:bg-indigo-100 dark:text-gray-300 dark:hover:bg-gray-700'
                }`}
              >
                {LANGUAGE_NAMES[item]}
              </button>
            ))}
          </div>
        )}

        {allEntries?.length === 0 && (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 text-gray-500 dark:text-gray-400">
            <p className="text-lg">生词本还是空的</p>
            <p>练习时点击单词旁的书签图标，或按 Ctrl + B，就能把单词加进来。</p>
          </div>
        )}

        {entries.length > 0 && (
          <>
            <ul className="customized-scrollbar mt-6 flex flex-1 select-text flex-col gap-3 overflow-y-auto px-1 pb-3">
              {pageEntries.map((entry) => (
                <WordBookRow key={`${entry.name}-${entry.notation}`} entry={entry} onRemove={() => removeFromWordBook(entry)} />
              ))}
            </ul>
            {totalPages > 1 && <Pagination className="justify-center pt-3" page={page} setPage={setPage} totalPages={totalPages} />}
          </>
        )}
      </div>
    </Layout>
  )
}
