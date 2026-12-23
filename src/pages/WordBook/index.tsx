import ExportButton from './ExportButton'
import WordBookRow from './WordBookRow'
import { useWordBookPractice } from './useWordBookPractice'
import PageFrame, { EmptyMessage } from '@/components/PageFrame'
import UndoToast from '@/components/UndoToast'
import { GHOST_BUTTON, PRIMARY_BUTTON } from '@/components/ui/styles'
import Pagination, { ITEM_PER_PAGE } from '@/pages/ErrorBook/Pagination'
import { hotkeyConfigAtom } from '@/store'
import type { LanguageType } from '@/typings'
import type { IWordBookEntry } from '@/utils/db/record'
import { removeFromWordBook, restoreToWordBook, useWordBook } from '@/utils/db/word-book'
import { formatHotkey } from '@/utils/hotkeys'
import { useAtomValue } from 'jotai'
import { useEffect, useMemo, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'

const UNDO_DURATION = 6000

export default function WordBookPage() {
  const { t } = useTranslation()
  const allEntries = useWordBook()
  const navigate = useNavigate()
  const hotkey = useAtomValue(hotkeyConfigAtom).toggleWordBook
  const { start, previous, goBack } = useWordBookPractice()

  // Pronunciation and typing rules belong to a language, so each language is a list of its own.
  const languages = useMemo(() => Array.from(new Set(allEntries?.map((entry) => entry.language))), [allEntries])
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageType>()
  const language = selectedLanguage && languages.includes(selectedLanguage) ? selectedLanguage : languages[0]
  const entries = useMemo(() => allEntries?.filter((entry) => entry.language === language) ?? [], [allEntries, language])

  const [selectedPage, setPage] = useState(1)
  const totalPages = Math.max(Math.ceil(entries.length / ITEM_PER_PAGE), 1)
  // Removing the last word of the last page leaves that page.
  const page = Math.min(selectedPage, totalPages)
  const pageEntries = entries.slice((page - 1) * ITEM_PER_PAGE, page * ITEM_PER_PAGE)

  const [removed, setRemoved] = useState<IWordBookEntry>()
  useEffect(() => {
    if (!removed) return
    const timer = window.setTimeout(() => setRemoved(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [removed])

  const remove = async (entry: IWordBookEntry) => {
    await removeFromWordBook(entry)
    setRemoved(entry)
  }

  const undo = async () => {
    if (!removed) return
    await restoreToWordBook(removed)
    setRemoved(undefined)
  }

  const close = () => navigate('/')
  useHotkeys('esc', (e) => {
    // The export menu closes itself on the same key.
    if (!e.defaultPrevented) close()
  })

  return (
    <PageFrame
      title={t('wordBook.title')}
      meta={entries.length > 0 ? t('wordBook.count', { count: entries.length }) : undefined}
      actions={
        <>
          {previous && (
            <button type="button" className={GHOST_BUTTON} onClick={goBack}>
              {t('wordBook.backTo', { name: previous.name })}
            </button>
          )}
          {entries.length > 0 && (
            <>
              <ExportButton entries={entries} />
              <button type="button" className={PRIMARY_BUTTON} onClick={() => start(entries)}>
                {t('wordBook.practice')}
              </button>
            </>
          )}
        </>
      }
      onClose={close}
    >
      {languages.length > 1 && (
        <div
          role="group"
          aria-label={t('wordBook.language')}
          className="mt-4 flex w-fit gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-gray-800"
        >
          {languages.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === language}
              onClick={() => {
                setSelectedLanguage(item)
                setPage(1)
              }}
              className={`rounded-md px-3 py-1 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                item === language
                  ? 'bg-white font-medium text-gray-900 shadow-sm dark:bg-gray-600 dark:text-white'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
              }`}
            >
              {t(`wordBook.languages.${item}`)}
            </button>
          ))}
        </div>
      )}

      {allEntries === null && <EmptyMessage title={t('wordBook.unavailable')} detail={t('wordBook.unavailableDetail')} />}
      {allEntries?.length === 0 && (
        <EmptyMessage
          title={t('wordBook.empty')}
          detail={hotkey ? t('wordBook.emptyDetailWithHotkey', { key: formatHotkey(hotkey) }) : t('wordBook.emptyDetail')}
        />
      )}

      {entries.length > 0 && (
        <>
          {/* The key returns to the top when the page changes. */}
          <ul
            key={`${language}-${page}`}
            className="customized-scrollbar -mx-2.5 mt-5 flex-1 select-text divide-y divide-gray-200 overflow-y-auto border-t border-gray-200 dark:divide-gray-800 dark:border-gray-800"
          >
            {pageEntries.map((entry) => (
              <WordBookRow key={`${entry.name}-${entry.notation}`} entry={entry} onRemove={() => remove(entry)} />
            ))}
          </ul>
          {totalPages > 1 && <Pagination className="pt-2" page={page} setPage={setPage} totalPages={totalPages} />}
        </>
      )}

      <div role="status" className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center">
        {removed && <UndoToast text={t('wordBook.removed', { word: removed.name })} onUndo={undo} />}
      </div>
    </PageFrame>
  )
}
