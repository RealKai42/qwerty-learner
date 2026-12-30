import EntryDetail from './EntryDetail'
import WordBookRow from './WordBookRow'
import ToastRow from '@/components/ToastRow'
import UndoToast from '@/components/UndoToast'
import { usePageMemory, useScrollMemory } from '@/hooks/usePageMemory'
import Pagination, { ITEM_PER_PAGE } from '@/pages/ErrorBook/Pagination'
import { showNotice } from '@/store/noticeAtom'
import type { LanguageType } from '@/typings'
import type { IWordBookEntry } from '@/utils/db/record'
import { getPlainWord } from '@/utils/writtenWord'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const UNDO_DURATION = 6000

/** The entries of one language, and the languages to choose from. */
export function useEntryLanguage(allEntries: IWordBookEntry[] | null | undefined) {
  const languages = useMemo(() => Array.from(new Set(allEntries?.map((entry) => entry.language))), [allEntries])
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageType>()
  const language = selectedLanguage && languages.includes(selectedLanguage) ? selectedLanguage : languages[0]
  const entries = useMemo(() => allEntries?.filter((entry) => entry.language === language) ?? [], [allEntries, language])
  return { entries, languages, language, setSelectedLanguage }
}

type EntryListProps = {
  /** Remembers the place in the list by this name. */
  name: string
  entries: IWordBookEntry[]
  language: LanguageType | undefined
  /** The name of the button that removes a word. */
  removeText: string
  getRemovedText: (word: string) => string
  /** Returns what was removed, for `onRestore`. */
  onRemove: (entry: IWordBookEntry) => Promise<IWordBookEntry[]>
  onRestore: (entries: IWordBookEntry[]) => Promise<void>
}

/** The pages of a word list. A removed word can be put back for a while. */
export default function EntryList({ name, entries, language, removeText, getRemovedText, onRemove, onRestore }: EntryListProps) {
  const { t } = useTranslation()
  // Another language starts at its first page.
  const [selected, setSelected] = usePageMemory(`${name}/page`, { language, page: 1 })
  const setPage = (page: number) => setSelected({ language, page })
  const totalPages = Math.max(Math.ceil(entries.length / ITEM_PER_PAGE), 1)
  // Removing the last word of the last page leaves that page.
  const page = Math.min(selected.language === language ? selected.page : 1, totalPages)
  const scrollRef = useScrollMemory<HTMLUListElement>(name, `${language}-${page}`)
  const pageEntries = entries.slice((page - 1) * ITEM_PER_PAGE, page * ITEM_PER_PAGE)

  const [removed, setRemoved] = useState<{ name: string; entries: IWordBookEntry[] }>()
  useEffect(() => {
    if (!removed) return
    const timer = window.setTimeout(() => setRemoved(undefined), UNDO_DURATION)
    return () => window.clearTimeout(timer)
  }, [removed])

  const remove = async (entry: IWordBookEntry) => {
    try {
      setRemoved({ name: getPlainWord(entry, entry.language), entries: await onRemove(entry) })
    } catch (error) {
      console.error('删除单词时出错：', error)
      showNotice(t('wordBook.saveFailed'))
    }
  }

  const [opened, setOpened] = useState<IWordBookEntry | null>(null)

  const undo = async () => {
    if (!removed) return
    try {
      await onRestore(removed.entries)
      setRemoved(undefined)
    } catch (error) {
      console.error('恢复单词时出错：', error)
      showNotice(t('wordBook.saveFailed'))
    }
  }

  return (
    <>
      {entries.length > 0 && (
        // The key returns to the top when the page changes.
        <ul
          key={`${language}-${page}`}
          ref={scrollRef}
          tabIndex={-1}
          className="customized-scrollbar -mx-2.5 mt-5 flex-1 overflow-y-auto scroll-fade pb-6 outline-hidden select-text phone:-mx-column phone:mt-0 phone:overscroll-contain phone:px-column"
        >
          {pageEntries.map((entry) => (
            <WordBookRow
              key={`${entry.name}-${entry.notation}`}
              entry={entry}
              removeText={removeText}
              onOpen={() => setOpened(entry)}
              onRemove={() => remove(entry)}
            />
          ))}
        </ul>
      )}
      <ToastRow>{removed && <UndoToast text={getRemovedText(removed.name)} onUndo={undo} />}</ToastRow>
      {totalPages > 1 && <Pagination className="pt-2" page={page} setPage={setPage} totalPages={totalPages} />}

      <EntryDetail entry={opened} onClose={() => setOpened(null)} />
    </>
  )
}
