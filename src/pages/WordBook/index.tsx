import ExportButton from './ExportButton'
import WordBookRow from './WordBookRow'
import { ICON_BUTTON, PRIMARY_BUTTON, SEGMENT, TEXT_BUTTON } from './styles'
import { useWordBookPractice } from './useWordBookPractice'
import Layout from '@/components/Layout'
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
import IconPrev from '~icons/tabler/chevron-left'
import IconNext from '~icons/tabler/chevron-right'
import IconX from '~icons/tabler/x'

const ITEM_PER_PAGE = 20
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
    <Layout>
      <div className="relative flex w-full max-w-5xl flex-1 flex-col overflow-hidden px-8 pb-2 pt-10">
        <div className="flex items-center gap-3 px-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('wordBook.title')}</h1>
          {entries.length > 0 && (
            <span className="text-sm text-gray-500 dark:text-gray-400">{t('wordBook.count', { count: entries.length })}</span>
          )}
          <div className="ml-auto flex items-center gap-1">
            {previous && (
              <button type="button" className={TEXT_BUTTON} onClick={goBack}>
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
            <button
              type="button"
              aria-label={t('wordBook.close')}
              title={t('hotkeys.tooltip', { text: t('common.close'), key: 'Esc' })}
              onClick={close}
              className={`ml-2 ${ICON_BUTTON}`}
            >
              <IconX className="h-5 w-5" />
            </button>
          </div>
        </div>

        {languages.length > 1 && (
          <div
            role="group"
            aria-label={t('wordBook.language')}
            className="mx-2 mt-4 flex w-fit gap-0.5 rounded-lg bg-gray-200/60 p-0.5 dark:bg-gray-800"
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
                className={`${SEGMENT} ${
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

        {allEntries === null && <Message title={t('wordBook.unavailable')} detail={t('wordBook.unavailableDetail')} />}
        {allEntries?.length === 0 && (
          <Message
            title={t('wordBook.empty')}
            detail={hotkey ? t('wordBook.emptyDetailWithHotkey', { key: formatHotkey(hotkey) }) : t('wordBook.emptyDetail')}
          />
        )}

        {entries.length > 0 && (
          <>
            {/* The key returns to the top when the page changes. */}
            <ul
              key={`${language}-${page}`}
              className="customized-scrollbar mt-5 flex-1 select-text overflow-y-auto border-t border-gray-200/70 dark:border-gray-800"
            >
              {pageEntries.map((entry) => (
                <WordBookRow key={`${entry.name}-${entry.notation}`} entry={entry} onRemove={() => remove(entry)} />
              ))}
            </ul>
            {totalPages > 1 && (
              <nav
                aria-label={t('wordBook.pagination')}
                className="flex items-center justify-center gap-2 pt-2 text-sm text-gray-600 dark:text-gray-300"
              >
                <button
                  type="button"
                  aria-label={t('wordBook.previousPage')}
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                  className={ICON_BUTTON}
                >
                  <IconPrev />
                </button>
                <span className="tabular-nums">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  aria-label={t('wordBook.nextPage')}
                  disabled={page === totalPages}
                  onClick={() => setPage(page + 1)}
                  className={ICON_BUTTON}
                >
                  <IconNext />
                </button>
              </nav>
            )}
          </>
        )}

        <div role="status" className="pointer-events-none absolute inset-x-0 bottom-14 flex justify-center">
          {removed && (
            <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-lg bg-gray-800 py-2 pl-4 pr-2 text-sm text-white shadow-lg dark:bg-gray-700">
              <span className="truncate">{t('wordBook.removed', { word: removed.name })}</span>
              <button
                type="button"
                onClick={undo}
                className="shrink-0 rounded-md px-2 py-1 font-medium text-indigo-300 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                {t('wordBook.undo')}
              </button>
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}

function Message({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 pb-16 text-center">
      <p className="text-lg font-medium text-gray-700 dark:text-gray-200">{title}</p>
      <p className="text-sm text-gray-500 dark:text-gray-400">{detail}</p>
    </div>
  )
}
